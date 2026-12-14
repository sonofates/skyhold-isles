import { isDemoIsland, type DemoIsland } from '../src/challenge/ids.ts';
import { REVISION } from '../src/challenge/setup.ts';
import type { defeatTip } from '../src/render2d/defeatTip.ts';
import { enemyName } from '../src/i18n/data.ts';
import type { RescueSnapshot } from '../src/sim/rescue.ts';
import type { SimReplayLog } from '../src/sim/replay.ts';

import { islandOwner, publicName, shareProfile, type ShareProfile } from '../src/challenge/profile.ts';

const nameKey = 'skyhold.publicNickname';
function nickname() {
  try {
    return localStorage.getItem(nameKey) ?? '';
  } catch {
    return '';
  }
}
function remember(value: string) {
  try {
    if (value) localStorage.setItem(nameKey, value);
    else localStorage.removeItem(nameKey);
  } catch {
    // A private tab may disable persistence. The current share still works.
  }
}
export interface Attempt extends ShareProfile {
  attempt: string;
  island: DemoIsland;
  seed: number;
  revision: string;
  handoff: RescueSnapshot | null;
}
const valid = (s: unknown): s is string => typeof s === 'string' && /^[\w-]{16}$/.test(s);
async function request(op: string, body: unknown) {
  const response = await fetch('/api/challenge?op=' + op, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(op === 'start' ? 6500 : 20000),
  });
  if (!response.ok) throw Error(String(response.status));
  return response.json();
}
export async function start(id: DemoIsland | null, code: string | null): Promise<Attempt | null> {
  if (code !== null && !valid(code)) throw Error('invite');
  if (!document.documentElement.hasAttribute('data-service')) {
    if (code !== null) throw Error('invite');
    return null;
  }
  try {
    const profile = shareProfile(document.documentElement.lang === 'tr' ? 'tr' : 'en', nickname());
    const run = await request('start', { ...(code ? { code } : { island: id }), ...profile });
    if (
      run.revision !== REVISION ||
      !isDemoIsland(run.island) ||
      (code ? !run.handoff : run.island !== id || run.handoff) ||
      !Number.isInteger(run.seed) ||
      typeof run.attempt !== 'string'
    )
      throw Error('revision');
    return run;
  } catch (e) {
    if (code !== null) throw e;
    return null;
  }
}

function element<K extends keyof HTMLElementTagNameMap>(kind: K, cls: string, text = '') {
  const e = document.createElement(kind);
  e.className = cls;
  e.textContent = text;
  return e;
}
function button(label: string, fn: () => void, cls = 'gold') {
  const b = element('button', cls, label);
  b.onclick = fn;
  return b;
}
function modal() {
  const panel = element('dialog', 'rescue-card');
  panel.setAttribute('aria-labelledby', 'result-title');
  panel.addEventListener('cancel', (e) => e.preventDefault());
  document.body.append(panel);
  return panel;
}
function title(label: string) {
  const h = element('h1', '', label);
  h.id = 'result-title';
  return h;
}

const lifeCount = (count: number) => count + (count === 1 ? ' life' : ' lives');

export function ready(tr: boolean, name: string, lives: number, gold: number, begin: () => void) {
  const panel = modal();
  panel.classList.add('takeover');
  panel.append(
    element('div', 'eyebrow', name),
    title(tr ? 'Komuta sende' : 'Take command'),
    element('p', '', tr ? lives + ' can · ' + gold + ' altın' : lifeCount(lives) + ' · ' + gold + ' gold'),
    button(tr ? 'Savunmaya başla' : 'Start defending', () => {
      panel.close();
      panel.remove();
      begin();
    }),
    button(tr ? 'Adalara dön' : 'All islands', () => location.assign('/2d.html'), 'back'),
  );
  panel.showModal();
}

export function results(tr: boolean, run: Attempt | null, log: SimReplayLog, name: string, loss: ReturnType<typeof defeatTip>, next?: string) {
  const panel = modal();
  const won = log.summary.outcome === 'won';
  const img = element('img', 'islet');
  img.alt = '';
  img.src = '/art2d/ui/island-' + log.levelId + '.webp';
  const story = element('div', 'story');
  const state = element('p', 'status');
  state.setAttribute('role', 'status');
  const controls = element('div', 'sharing');
  const actions = element('div', 'actions');
  const headline = won
    ? tr
      ? 'Ada kurtuldu!'
      : 'Island saved!'
    : tr
    ? 'Bu adayı kurtar'
    : 'Rescue this island';
  const wave = tr ? log.summary.waveReached + '. dalga' : 'Wave ' + log.summary.waveReached;
  const lead = won
    ? tr
      ? log.summary.stars + ' yıldız · ' + log.summary.lives + ' can'
      : log.summary.stars +
        (log.summary.stars === 1 ? ' star · ' : ' stars · ') +
        lifeCount(log.summary.lives)
    : tr ? 'Kalen düştü.' : 'Your keep fell.';
  const copyLead = element('p', '', lead);
  const heading = title(won ? headline : tr ? 'Yenilgi' : 'Defeat');
  story.append(element('div', 'eyebrow', name + ' · ' + wave), heading, copyLead, state, controls, actions);
  if (!won && loss) {
    // Every enemy name in the demo forms its English plural with -s.
    const enemy = enemyName(loss.enemy);
    const leaked = loss.count + ' ' + enemy + (tr ? ' geçti.' : (loss.count === 1 ? '' : 's') + ' got through.');
    copyLead.after(element('p', 'leak', leaked + ' ' + loss.caption));
  }
  actions.append(
    button(tr ? 'Tekrar dene' : 'Retry', () => location.reload(), won && next ? 'back' : 'gold'),
    button(tr ? 'Adalar' : 'Islands', () => location.assign('/2d.html'), 'back'),
  );
  if (won && next) actions.prepend(button(tr ? 'Sonraki ada' : 'Next island', () => location.assign(next)));
  // Replace the search URL with the app URL once the store page is public.
  const wishlist = element('a', 'back wishlist', tr ? 'Steam’de devam et' : 'Continue on Steam');
  wishlist.href = 'https://store.steampowered.com/search/?term=Skyhold%20Isles';
  wishlist.target = '_blank';
  wishlist.rel = 'noopener noreferrer';
  wishlist.title = tr ? 'İstek listesi yakında · Steam’de ara' : 'Wishlist coming soon · Search Steam';
  actions.append(wishlist);
  panel.append(img, story);
  panel.showModal();
  if (!run) {
    state.textContent = tr ? 'Çevrimdışı oyun · Skor kaydedilmedi.' : 'Offline play · Score not saved.';
    return;
  }
  const profile = run;
  function share(original: string, seconds: number) {
    heading.textContent = headline;
    copyLead.textContent = tr
      ? 'Kalen düştü. Son ' + seconds + ' saniyeyi bir arkadaşın oynasın.'
      : 'Your keep fell. Give a friend the last ' + seconds + ' seconds.';
    const editor = element('form', 'nickname');
    const label = element('label', '', tr ? 'Adın?' : 'Your name?');
    const input = element('input', '');
    input.id = 'share-name';
    label.htmlFor = input.id;
    input.maxLength = 20;
    input.autocomplete = 'off';
    input.enterKeyHint = 'done';
    input.placeholder = tr ? 'İsteğe bağlı' : 'Optional';
    input.value = nickname();
    const save = element('button', 'apply', tr ? 'Tamam' : 'Save');
    save.type = 'submit';
    save.hidden = true;
    editor.append(label, input, save);
    story.insertBefore(editor, state);

    let saved = input.value;
    let current = profile.displayName;
    let sending = false;
    const sync = () => {
      const dirty = input.value !== saved;
      save.hidden = !dirty;
      controls.inert = dirty;
      controls.classList.toggle('editing', dirty);
      const invalid = dirty && !!input.value.trim() && !publicName(input.value);
      save.disabled = invalid;
      if (invalid) {
        state.textContent = tr ? 'Adında harf veya rakam kullan.' : 'Include a letter or number.';
        return;
      }
      state.textContent = islandOwner(
        dirty ? shareProfile(profile.locale, input.value) : { locale: profile.locale, displayName: current },
      );
    };
    input.oninput = sync;
    editor.onsubmit = async (e) => {
      e.preventDefault();
      if (sending || save.disabled || input.value === saved) return;
      sending = true;
      input.readOnly = true;
      save.disabled = true;
      state.textContent = tr ? 'Bağlantı hazırlanıyor…' : 'Preparing link…';
      try {
        const next = shareProfile(profile.locale, input.value);
        const result =
          next.displayName === profile.displayName
            ? { code: original, ...next }
            : await request('share', { code: original, displayName: input.value });
        if (
          !valid(result.code) ||
          result.displayName !== next.displayName ||
          result.locale !== profile.locale
        )
          throw Error('share');
        current = result.displayName;
        saved = input.value.trim() ? current : '';
        remember(saved);
        input.value = saved;
        sync();
        renderLinks(result.code, seconds, islandOwner(result));
        input.blur();
        controls.querySelector<HTMLElement>('button,a')?.focus({ preventScroll: true });
      } catch {
        state.textContent = tr ? 'Ad kaydedilemedi. Tekrar dene.' : 'Could not save the name. Try again.';
      } finally {
        sending = false;
        input.readOnly = false;
        save.disabled = false;
      }
    };
    sync();
    renderLinks(original, seconds, islandOwner(profile));
  }

  // All share controls get the same immutable URL. No asynchronous work
  // before navigator.share, so the tap still has transient user activation.
  function renderLinks(code: string, seconds: number, owner: string) {
    controls.replaceChildren();
    const text = tr
      ? owner + ' · ' + name + '. Kale düşmeden ' + seconds + ' saniye önce devral. Kurtarabilir misin?'
      : owner +
        ' · ' +
        name +
        '. Take command ' +
        seconds +
        ' seconds before the keep falls. Can you save it?';
    const url = location.origin + '/play/' + code;
    const link = element('input', 'link');
    link.value = url;
    link.readOnly = true;
    link.setAttribute('aria-label', tr ? 'Davet bağlantısı' : 'Invite link');
    link.onfocus = () => link.select();
    const copy = button(
      tr ? 'Bağlantıyı kopyala' : 'Copy link',
      async () => {
        try {
          await navigator.clipboard.writeText(url);
          state.textContent = tr ? 'Bağlantı kopyalandı.' : 'Link copied.';
        } catch {
          link.hidden = false;
          link.focus();
          link.select();
          state.textContent = tr ? 'Bağlantıyı seçip kopyala.' : 'Select and copy the link.';
        }
      },
      'back copy-link',
    );
    if (typeof navigator.share === 'function')
      controls.append(
        button(tr ? 'Paylaş' : 'Share', async () => {
          try {
            await navigator.share({ title: headline, text, url });
          } catch (e) {
            if (!(e instanceof DOMException && e.name === 'AbortError')) {
              link.hidden = false;
              link.select();
            }
          }
        }),
      );
    link.hidden = true;
    const whatsapp = element('a', 'whatsapp', 'WhatsApp');
    whatsapp.href = 'https://wa.me/?text=' + encodeURIComponent(text + '\n' + url);
    whatsapp.target = '_blank';
    whatsapp.rel = 'noopener noreferrer';
    controls.append(whatsapp, copy, link);
    const retry = actions.querySelector('button')!;
    retry.className = 'back';
    if (document.activeElement === retry) controls.querySelector<HTMLElement>('button,a')?.focus();
  }
  const subject = 'score&attempt=' + encodeURIComponent(run.attempt);
  const verify = async () => {
    controls.replaceChildren();
    state.textContent = tr ? 'Savaş doğrulanıyor…' : 'Verifying battle…';
    try {
      const receipt = await request(subject, {
        revision: REVISION,
        inputs: log.commands,
        stateHash: log.summary.stateHash,
      });
      if (receipt.result.stateHash !== log.summary.stateHash) throw Error('receipt');
      if (won) {
        state.textContent = tr ? 'Doğrulanmış puan ' + receipt.score : 'Verified score ' + receipt.score;
      } else if (receipt.code === null) {
        state.textContent = tr ? 'Kurtarma yolu bulunamadı.' : 'No winning route found.';
      } else {
        if (!valid(receipt.code) || ![15, 20, 25, 30].includes(receipt.seconds)) throw Error('receipt');
        share(receipt.code, receipt.seconds);
      }
    } catch (e) {
      const failed = e instanceof Error && e.message === '422';
      state.textContent = failed
        ? tr
          ? 'Savaş doğrulanamadı.'
          : 'Battle could not be verified.'
        : e instanceof Error && e.message === '429'
        ? tr
          ? 'Bir dakika sonra tekrar dene.'
          : 'Try again in a minute.'
        : tr
        ? 'Sonuç kaydedilemedi.'
        : 'Could not save this result.';
      if (!failed) controls.append(button(tr ? 'Yeniden gönder' : 'Submit again', verify, 'back'));
    }
  };
  void verify();
}
