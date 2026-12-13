import { isDemoIsland, type DemoIsland } from '../src/challenge/ids.ts';
import { REVISION } from '../src/challenge/setup.ts';
import type { RescueSnapshot } from '../src/sim/rescue.ts';
import type { SimReplayLog } from '../src/sim/replay.ts';

export interface Attempt {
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
    const run = await request('start', code ? { code } : { island: id });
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
      : log.summary.stars + (log.summary.stars === 1 ? ' star · ' : ' stars · ') + lifeCount(log.summary.lives)
    : tr
      ? 'Kalen düştü. Son 15 saniyeyi sen oynar mısın?'
      : 'Your keep fell. Can you turn the last 15 seconds around?';
  const copyLead = element('p', '', lead);
  if (!run && !won)
    copyLead.textContent = tr
      ? 'Kale düştü. Farklı bir dizilim dene.'
      : 'The keep fell. Try a different defense.';
  story.append(
    element('div', 'eyebrow', name + ' · ' + wave),
    title(!run && !won ? (tr ? 'Yenilgi' : 'Defeat') : headline),
    copyLead,
    state,
    controls,
    actions,
  );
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
  function share(code: string) {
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
      typeof navigator.share === 'function' ? 'back' : 'gold',
    );
    if (typeof navigator.share === 'function')
      controls.append(
        button(tr ? 'Paylaş' : 'Share', async () => {
          try {
            await navigator.share({ title: headline, text: name + ' · ' + lead, url });
          } catch (e) {
            if (!(e instanceof DOMException && e.name === 'AbortError')) {
              link.hidden = false;
              link.select();
            }
          }
        }),
      );
    link.hidden = true;
    controls.append(copy, link);
    const retry = actions.querySelector('button')!;
    retry.className = 'back';
    if (document.activeElement === retry) controls.querySelector('button')?.focus();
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
      if (receipt.result.stateHash !== log.summary.stateHash || (!won && !valid(receipt.code)))
        throw Error('receipt');
      state.textContent = won
        ? tr
          ? 'Doğrulanmış puan ' + receipt.score
          : 'Verified score ' + receipt.score
        : tr
          ? 'Kurtarma bağlantısı hazır.'
          : 'Rescue link ready.';
      if (!won) share(receipt.code);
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
