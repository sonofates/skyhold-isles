/**
 * Audit repro (it.fails = the bug is present; the test flips red once it is fixed).
 *
 * Native IAP (src/platform/iap.ts) only writes non-consumable entitlements to the local cache from
 * `purchase()` and an explicit `restore()`. `products()` already fetches CustomerInfo on every store
 * open, but uses it only to reconcile crystal packs. So a `full_unlock` whose purchase finished
 * outside the `purchase()` promise (app killed after the store charged, Android "pending" payment
 * completed later, bought on another device) stays locked until the player finds Restore.
 * Dormant while MOBILE_STORE_LIVE is false.
 */
import { describe, expect, it } from 'vitest';
import type { CustomerInfo, PurchasesStoreProduct } from '@revenuecat/purchases-capacitor';
import { createIapStore, type NativePurchasesBridge } from '../../src/platform/iap.ts';
import { FULL_UNLOCK_ENTITLEMENT } from '../../src/platform/iapProducts.ts';
import { MOBILE_APP_ID } from '../../src/platform/mobileConfig.ts';
import { createPlatformAdapter } from '../../src/platform/platform.ts';

function memStorage(): { getItem(k: string): string | null; setItem(k: string, v: string): void } {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

describe('native IAP entitlement sync', () => {
  it.fails('a full_unlock already active in CustomerInfo is owned after the store is opened', async () => {
    const storage = memStorage();
    const platform = {
      ...createPlatformAdapter({ bridge: null, mobile: null, storage }),
      isMobile: true,
      mobilePlatform: 'android' as const,
    };
    const owned = {
      entitlements: { active: { [FULL_UNLOCK_ENTITLEMENT]: { identifier: FULL_UNLOCK_ENTITLEMENT, isActive: true } }, all: {} },
      allPurchasedProductIdentifiers: [`${MOBILE_APP_ID}.full_unlock`],
      nonSubscriptionTransactions: [],
    } as unknown as CustomerInfo;
    const product = {
      identifier: `${MOBILE_APP_ID}.full_unlock`,
      title: 'Full',
      description: 'Full',
      priceString: '$4.99',
      currencyCode: 'USD',
    } as unknown as PurchasesStoreProduct;
    const nativeBridge: NativePurchasesBridge = {
      isConfigured: () => true,
      ensureConfigured: async () => ({ ok: true }),
      getProducts: async () => [product],
      purchaseStoreProduct: async () => ({ customerInfo: owned }),
      getCustomerInfo: async () => ({ customerInfo: owned }),
      restorePurchases: async () => ({ customerInfo: owned }),
    };
    // Relaunch after the purchase completed outside purchase(): fresh cache, store says "owned".
    const store = createIapStore({ platform, mode: 'native', storage, nativeBridge });
    await store.products();
    expect(store.owned(FULL_UNLOCK_ENTITLEMENT)).toBe(true);
  });
});
