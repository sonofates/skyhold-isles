/**
 * Native IAP keeps the entitlement cache in step with RevenueCat's CustomerInfo: an unlock bought
 * outside purchase() is picked up at store creation and on every products() call, and a refunded
 * full_unlock (no longer in CustomerInfo) is revoked. A purchase that lands while an older sync is in
 * flight is never undone by it.
 */
import { describe, expect, it } from 'vitest';
import type { CustomerInfo, PurchasesStoreProduct } from '@revenuecat/purchases-capacitor';
import { createIapStore, type NativePurchasesBridge } from '../../src/platform/iap.ts';
import { FULL_UNLOCK_ENTITLEMENT } from '../../src/platform/iapProducts.ts';
import { MOBILE_APP_ID } from '../../src/platform/mobileConfig.ts';
import { createPlatformAdapter } from '../../src/platform/platform.ts';

const SKU = `${MOBILE_APP_ID}.full_unlock`;

function memStorage(): { getItem(k: string): string | null; setItem(k: string, v: string): void } {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

function info(owned: boolean): CustomerInfo {
  return {
    entitlements: {
      active: owned ? { [FULL_UNLOCK_ENTITLEMENT]: { identifier: FULL_UNLOCK_ENTITLEMENT, isActive: true } } : {},
      all: {},
    },
    allPurchasedProductIdentifiers: owned ? [SKU] : [],
    nonSubscriptionTransactions: [],
  } as unknown as CustomerInfo;
}

const product = {
  identifier: SKU,
  title: 'Full',
  description: 'Full',
  priceString: '$4.99',
  currencyCode: 'USD',
} as unknown as PurchasesStoreProduct;

function platform(storage: ReturnType<typeof memStorage>) {
  return {
    ...createPlatformAdapter({ bridge: null, mobile: null, storage }),
    isMobile: true,
    mobilePlatform: 'android' as const,
  };
}

function bridge(state: { owned: boolean }, hooks: { infoGate?: Promise<void> } = {}): NativePurchasesBridge {
  return {
    isConfigured: () => true,
    ensureConfigured: async () => ({ ok: true }),
    getProducts: async () => [product],
    purchaseStoreProduct: async () => {
      state.owned = true;
      return { customerInfo: info(true) };
    },
    getCustomerInfo: async () => {
      const snapshot = info(state.owned);
      if (hooks.infoGate) await hooks.infoGate;
      return { customerInfo: snapshot };
    },
    restorePurchases: async () => ({ customerInfo: info(state.owned) }),
  };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('native IAP entitlement sync', () => {
  it.each([false, true])('ignores an older boot response after a newer store sync (old owned=%s)', async (oldOwned) => {
    const storage = memStorage();
    let release!: (value: { customerInfo: CustomerInfo }) => void;
    const bootInfo = new Promise<{ customerInfo: CustomerInfo }>((resolve) => { release = resolve; });
    let requests = 0;
    const nativeBridge: NativePurchasesBridge = {
      ...bridge({ owned: !oldOwned }),
      getCustomerInfo: () => ++requests === 1 ? bootInfo : Promise.resolve({ customerInfo: info(!oldOwned) }),
    };
    const store = createIapStore({ platform: platform(storage), mode: 'native', storage, nativeBridge });
    await flush(); // boot request is still pending
    await store.products();
    expect(store.owned(FULL_UNLOCK_ENTITLEMENT)).toBe(!oldOwned);
    release({ customerInfo: info(oldOwned) });
    await flush();
    expect(store.owned(FULL_UNLOCK_ENTITLEMENT)).toBe(!oldOwned);

    const offline = bridge({ owned: oldOwned });
    offline.getCustomerInfo = async () => { throw new Error('offline'); };
    const relaunch = createIapStore({ platform: platform(storage), mode: 'native', storage, nativeBridge: offline });
    await flush();
    expect(relaunch.owned(FULL_UNLOCK_ENTITLEMENT)).toBe(!oldOwned);
  });

  it('a stale owned response cannot undo a refund found by Restore', async () => {
    const storage = memStorage();
    let release!: (value: { customerInfo: CustomerInfo }) => void;
    const bootInfo = new Promise<{ customerInfo: CustomerInfo }>((resolve) => { release = resolve; });
    const nativeBridge: NativePurchasesBridge = {
      ...bridge({ owned: false }),
      getCustomerInfo: () => bootInfo,
    };
    const store = createIapStore({ platform: platform(storage), mode: 'native', storage, nativeBridge });
    await flush();
    expect((await store.restore()).ok).toBe(true);
    release({ customerInfo: info(true) });
    await flush();
    expect(store.owned(FULL_UNLOCK_ENTITLEMENT)).toBe(false);
  });

  it('picks up an unlock owned elsewhere at store creation (no store visit needed)', async () => {
    const storage = memStorage();
    const store = createIapStore({ platform: platform(storage), mode: 'native', storage, nativeBridge: bridge({ owned: true }) });
    await flush();
    expect(store.owned(FULL_UNLOCK_ENTITLEMENT)).toBe(true);
    // Persisted: a relaunch without network still has it.
    const offline = bridge({ owned: true });
    offline.getCustomerInfo = async () => {
      throw new Error('offline');
    };
    const again = createIapStore({ platform: platform(storage), mode: 'native', storage, nativeBridge: offline });
    await flush();
    expect(again.owned(FULL_UNLOCK_ENTITLEMENT)).toBe(true);
  });

  it('revokes a refunded full_unlock on the next products() call', async () => {
    const storage = memStorage();
    const state = { owned: false };
    const store = createIapStore({ platform: platform(storage), mode: 'native', storage, nativeBridge: bridge(state) });
    await flush();
    expect((await store.purchase('full_unlock')).ok).toBe(true);
    expect(store.owned(FULL_UNLOCK_ENTITLEMENT)).toBe(true);
    state.owned = false; // refunded in the store
    await store.products();
    expect(store.owned(FULL_UNLOCK_ENTITLEMENT)).toBe(false);
    // And the persisted cache dropped it too.
    const relaunch = createIapStore({ platform: platform(storage), mode: 'native', storage, nativeBridge: bridge(state) });
    expect(relaunch.owned(FULL_UNLOCK_ENTITLEMENT)).toBe(false);
  });

  it('Restore also revokes a refund', async () => {
    const storage = memStorage();
    const state = { owned: true };
    const store = createIapStore({ platform: platform(storage), mode: 'native', storage, nativeBridge: bridge(state) });
    await flush();
    expect(store.owned(FULL_UNLOCK_ENTITLEMENT)).toBe(true);
    state.owned = false;
    const res = await store.restore();
    expect(res.ok).toBe(true);
    expect(store.owned(FULL_UNLOCK_ENTITLEMENT)).toBe(false);
  });

  it('a sync fetched before a purchase never revokes that purchase', async () => {
    const storage = memStorage();
    const state = { owned: false };
    let open!: () => void;
    const gate = new Promise<void>((r) => {
      open = r;
    });
    const store = createIapStore({ platform: platform(storage), mode: 'native', storage, nativeBridge: bridge(state, { infoGate: gate }) });
    await flush(); // creation-time CustomerInfo fetched (not owned) but held at the gate
    expect((await store.purchase('full_unlock')).ok).toBe(true);
    open();
    await flush();
    expect(store.owned(FULL_UNLOCK_ENTITLEMENT)).toBe(true);
  });
});
