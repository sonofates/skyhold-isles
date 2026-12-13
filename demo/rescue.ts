import { isDemoIsland, type DemoIsland } from '../src/challenge/ids.ts';
import { REVISION } from '../src/challenge/setup.ts';
import type { RescueSnapshot } from '../src/sim/rescue.ts';
import type { SimReplayLog } from '../src/sim/replay.ts';

import { islandOwner, shareProfile, type ShareProfile } from '../src/challenge/profile.ts';

const nameKey = 'skyhold.publicNickname';
function nickname() {
  try {
    return localStorage.getItem(nameKey) ?? '';
  } catch {
    return '';
  }
}
export function nameField(tr: boolean) {
  const label = element('label', 'nickname', tr ? 'Kartta görünecek ad' : 'Name on your card');
  const input = element('input', '');
  input.maxLength = 20;
  input.autocomplete = 'off';
  input.placeholder = tr ? 'Kaptan' : 'Captain';
  input.value = nickname();
  input.oninput = () => {
    try {
      localStorage.setItem(nameKey, input.value);
    } catch {
      /* Offline storage is optional. */
    }
  };
  label.append(input);
  return label;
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

export function results(tr: boolean, run: Attempt | null, log: SimReplayLog, name: string, next?: string) {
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
    : tr
      ? 'Kalen düştü. Farklı bir dizilim dene.'
      : 'Your keep fell. Try a different defense.';
  const copyLead = element('p', '', lead);
  const heading = title(won ? headline : tr ? 'Yenilgi' : 'Defeat');
  story.append(element('div', 'eyebrow', name + ' · ' + wave), heading, copyLead, state, controls, actions);
  actions.append(
    button(tr ? 'Tekrar dene' : 'Retry', () => location.reload(), won && next ? 'back' : 'gold'),
    button(tr ? 'Adalar' : 'Islands', () => location.assign('/2d.html'), 'back'),
  );
  if (won && next) actions.prepend(button(tr ? 'Sonraki ada' : 'Next island', () => location.assign(next)));
  panel.append(img, story);
  panel.showModal();
  if (!run) {
    state.textContent = tr ? 'Çevrimdışı oyun · Skor kaydedilmedi.' : 'Offline play · Score not saved.';
    return;
  }
  const owner = islandOwner(run);
  function share(code: string, seconds: number) {
    const text = tr
      ? owner + ' · ' + name + '. Kale düşmeden ' + seconds + ' saniye önce devral. Kurtarabilir misin?'
      : owner +
        ' · ' +
        name +
        '. Take command ' +
        seconds +
        ' seconds before the keep falls. Can you save it?';
    heading.textContent = headline;
    copyLead.textContent = tr
      ? 'Kalen düştü. Son ' + seconds + ' saniyeyi bir arkadaşın oynasın.'
      : 'Your keep fell. Give a friend the last ' + seconds + ' seconds.';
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
        state.textContent = owner;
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
