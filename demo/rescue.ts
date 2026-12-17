import { isDemoIsland, type DemoIsland } from '../src/challenge/ids.ts';
import { REVISION } from '../src/challenge/setup.ts';
import type { defeatTip } from '../src/render2d/defeatTip.ts';
import { enemyArtFor, type ArtManifest } from '../src/render2d/manifest.ts';
import { ENEMY_DEFS } from '../src/data/enemies.ts';
import { enemyName } from '../src/i18n/data.ts';
import type { RescueSnapshot } from '../src/sim/rescue.ts';
import type { SimReplayLog } from '../src/sim/replay.ts';

import { islandOwner, publicName, shareProfile, type ShareProfile } from '../src/challenge/profile.ts';
import { resultAction } from '../src/render2d/ui/resultAction.ts';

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
function button(label: string, fn: () => void, cls: string) {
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

export function ready(tr: boolean, id: DemoIsland, name: string, lives: number, gold: number, begin: () => void) {
  const panel = modal();
  panel.classList.add('takeover');
  const island = element('div', 'takeover-island');
  island.append(painting('islet', 'ui/island-' + id + '.webp'), element('strong', '', name));
  const command = element('div', 'takeover-command');
  const supplies = element('div', 'takeover-stats');
  const hp = element('span', '', tr ? lives + ' can' : lifeCount(lives));
  const coins = element('span', '', gold + (tr ? ' altın' : ' gold'));
  hp.prepend(painting('', 'icon-heart.webp'));
  coins.prepend(painting('', 'icon-crown-coins.webp'));
  supplies.append(hp, coins);
  const start = resultAction('button', tr ? 'Savunmaya başla' : 'Start defending', 'play');
  start.classList.add('demo-action', 'gold');
  start.onclick = () => {
    panel.close();
    panel.remove();
    begin();
  };
  const map = resultAction('button', tr ? 'Adalara dön' : 'All islands', 'map');
  map.classList.add('demo-action', 'back');
  map.onclick = () => location.assign('/2d.html');
  command.append(title(tr ? 'Komuta sende' : 'Take command'), supplies, start, map);
  panel.append(island, command);
  panel.showModal();
}

function painting(cls: string, path: string) {
  const img = element('img', cls);
  img.alt = '';
  img.draggable = false;
  img.onerror = () => img.remove();
  img.src = '/art2d/' + path;
  return img;
}

export function results(tr: boolean, run: Attempt | null, log: SimReplayLog, name: string,
  loss?: ReturnType<typeof defeatTip>, next?: string, art?: ArtManifest, waves?: number, openCard?: () => void) {
  const panel = modal();
  const won = log.summary.outcome === 'won';
  panel.classList.add('battle-result', won ? 'victory' : 'defeat');
  const board = element('div', 'parchment');
  const scene = element('div', 'result-scene');
  scene.append(painting('islet', 'ui/island-' + log.levelId + '.webp'));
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
  const wave = (tr ? 'Dalga ' : 'Wave ') + log.summary.waveReached + (waves ? '/' + waves : '');
  const defeat = tr ? 'Kalen düştü.' : 'Your keep fell.';
  const heading = title(won ? headline : defeat);
  const report = element('div', 'result-report');
  const copyLead = element('p', 'invite-lead');
  report.append(element('div', 'wave', wave), element('h2', '', name));
  if (won) {
    const stars = element('div', 'result-stars');
    stars.setAttribute('role', 'img');
    stars.setAttribute('aria-label', log.summary.stars + (tr ? ' yıldız' : log.summary.stars === 1 ? ' star' : ' stars'));
    for (let i = 0; i < 3; i++)
      stars.append(painting('', i < log.summary.stars ? 'ui/star.webp' : 'ui/star-empty.webp'));
    const spoils = element('div', 'spoils');
    spoils.append(painting('', 'icon-heart.webp'), tr ? log.summary.lives + ' can' : lifeCount(log.summary.lives),
      painting('', 'icon-crown-coins.webp'), log.summary.gold + (tr ? ' altın' : ' gold'));
    report.append(stars, spoils);
  }
  if (!won && loss) {
    // Use the same sprite and counter that were available in this battle.
    const foe = art && art.enemies[enemyArtFor(art, loss.enemy, !!ENEMY_DEFS[loss.enemy].flying).art];
    if (foe) scene.append(painting('raider', foe.file));
    const enemy = enemyName(loss.enemy);
    const leaked = loss.count + ' ' + enemy + (tr ? ' geçti.' : (loss.count === 1 ? '' : 's') + ' got through.');
    const hint = element('p', 'counter');
    const tower = art?.towers[loss.type]?.tiers[0];
    if (tower) hint.append(painting('', tower));
    hint.append(element('span', '', loss.caption));
    report.append(element('p', 'leak', leaked), hint);
  }
  const retry = resultAction('button', tr ? 'Tekrar dene' : 'Retry', 'retry');
  retry.onclick = () => location.reload();
  const islands = resultAction('button', tr ? 'Adalar' : 'Islands', 'map');
  islands.classList.add('map');
  islands.onclick = () => location.assign('/2d.html');
  let primary = retry;
  if (won && next) {
    primary = resultAction('button', tr ? 'Sonraki ada' : 'Next island', 'next');
    primary.onclick = () => location.assign(next);
  }
  primary.classList.add('main');
  primary.autofocus = true;
  actions.append(islands, primary);
  if (primary !== retry) actions.append(retry);
  // Replace the search URL with the app URL once the store page is public.
  const wishlist = element('a', 'wishlist', tr ? 'Steam’de devam et' : 'Continue on Steam');
  wishlist.href = 'https://store.steampowered.com/search/?term=Skyhold%20Isles';
  wishlist.target = '_blank';
  wishlist.rel = 'noopener noreferrer';
  wishlist.title = tr ? 'İstek listesi yakında · Steam’de ara' : 'Wishlist coming soon · Search Steam';
  const footer = element('footer', '');
  footer.append(state);
  if (openCard) footer.append(button(tr ? 'Kaptan kartı' : 'Captain’s card', openCard, 'postcard'));
  footer.append(wishlist);
  const invite = element('div', 'invite');
  invite.append(copyLead, controls);
  const recap = element('div', 'recap');
  recap.append(scene, report);
  story.append(heading, recap, invite);
  board.append(story, actions);
  panel.append(board, footer);
  panel.showModal();
  if (!run) {
    state.textContent = tr ? 'Skor kaydedilmedi.' : 'Score not saved.';
    return;
  }
  const profile = run;
  function share(original: string, seconds: number) {
    panel.classList.add('verified-rescue');
    heading.textContent = headline;
    copyLead.textContent = defeat + (tr
      ? ' Son ' + seconds + ' saniyeyi bir arkadaşın oynasın.'
      : ' Give a friend the last ' + seconds + ' seconds.');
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
    const save = resultAction('button', tr ? 'Tamam' : 'Save', 'ok');
    save.classList.add('apply');
    save.type = 'submit';
    save.hidden = true;
    editor.append(label, input, save);
    invite.insertBefore(editor, controls);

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
    const copy = resultAction('button', tr ? 'Kopyala' : 'Copy link', 'copy');
    copy.classList.add('copy-link');
    if (tr) copy.setAttribute('aria-label', 'Bağlantıyı kopyala');
    const selectLink = () => {
      link.hidden = false;
      link.focus();
      link.select();
      state.textContent = tr ? 'Bağlantıyı seçip kopyala.' : 'Select and copy the link.';
    };
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(url);
        state.textContent = tr ? 'Bağlantı kopyalandı.' : 'Link copied.';
      } catch {
        selectLink();
      }
    };
    if (typeof navigator.share === 'function') {
      const share = resultAction('button', tr ? 'Paylaş' : 'Share', 'share');
      share.onclick = async () => {
        try {
          await navigator.share({ title: headline, text, url });
        } catch (e) {
          if (!(e instanceof DOMException && e.name === 'AbortError')) selectLink();
        }
      };
      controls.append(share);
    }
    link.hidden = true;
    const whatsapp = resultAction('a', 'WhatsApp', 'whatsapp');
    whatsapp.classList.add('whatsapp');
    whatsapp.href = 'https://wa.me/?text=' + encodeURIComponent(text + '\n' + url);
    whatsapp.target = '_blank';
    whatsapp.rel = 'noopener noreferrer';
    controls.append(whatsapp, copy, link);
    if (document.activeElement === retry) controls.querySelector<HTMLElement>('button,a')?.focus({ preventScroll: true });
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
      if (!failed) {
        const submit = resultAction('button', tr ? 'Yeniden gönder' : 'Submit again', 'retry');
        submit.onclick = verify;
        controls.append(submit);
      }
    }
  };
  void verify();
}
