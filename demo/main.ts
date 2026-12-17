import { isDesktopClient } from '../src/render2d/renderResolution.ts';
import { startWebOutbox, watchWebBattle } from '../src/telemetry/client.ts';
import { Application } from 'pixi.js';
import { Game2D } from '../src/render2d/game2d.ts';
import { loadArt } from '../src/render2d/assets2d.ts';
import { enemyArtKeys, runEnemyTypes } from '../src/render2d/enemyArtSet.ts';
import { createHeroHud2D, type HeroHud2D } from '../src/render2d/ui/heroHud2d.ts';
import { heroArtFiles } from '../src/render2d/ui/heroBits.ts';
import { mountAbilityBar2D, abilityArtFiles, type AbilityBar2D } from '../src/render2d/ui/abilityBar2d.ts';
import { mapAnimLayer } from '../src/render2d/mapAnimLayer.ts';
import { mapLifeLayer } from '../src/render2d/mapLifeLayer.ts';
import { getLevelById, LEVELS_2D } from '../src/data/levels2d/index.ts';
import { start, ready, results, type Attempt } from './rescue.ts';
import { restoreRescue } from '../src/sim/rescue.ts';
import { REVISION } from '../src/challenge/setup.ts';
import { setupFor } from '../src/challenge/setup.ts';
import { DEMO_IDS, isDemoIsland, type DemoIsland } from '../src/challenge/ids.ts';
import { initLocale, getLocale } from '../src/i18n/index.ts';
import { islandName } from '../src/i18n/data.ts';
import '@fontsource-variable/fredoka';
import '../src/render2d/ui/fredokaTr.css';
import { loadHudFonts } from '../src/render2d/hudFont.ts';
import './style.css';
import './results.css';
import { buildGuide } from './guide.ts';

import { installRotateCard, ROTATE_QUERY } from '../src/render2d/ui/rotateCard.ts';

startWebOutbox();
initLocale();
installRotateCard();
const portrait = matchMedia(ROTATE_QUERY);
const tr = getLocale() === 'tr';
document.documentElement.lang = tr ? 'tr' : 'en';
const root = document.querySelector<HTMLElement>('#stage')!;
const select = document.querySelector<HTMLElement>('#select')!;
const entry = (id: string) => '/2d.html?level=' + id;
const home = () => location.assign('/2d.html');
function menu() {
  root.hidden = true;
  select.hidden = false;
  const heading = select.querySelector('h1')!;
  heading.textContent = tr ? 'Adanı seç' : 'Choose your island';
  const list = select.querySelector('nav')!;
  for (const [index, level] of LEVELS_2D.entries()) {
    const link = document.createElement('a');
    link.href = entry(level.id);
    const icon = new Image();
    icon.alt = '';
    icon.src = '/art2d/ui/island-' + level.id + '.webp';
    const label = document.createElement('span');
    label.textContent = islandName(level);
    const number = document.createElement('b');
    number.textContent = String(index + 1);
    label.prepend(number, ' ');
    link.append(icon, label);
    list.append(link);
  }
}
function fail(text: string) {
  select.hidden = true;
  root.hidden = false;
  const message = document.createElement('p');
  message.textContent = text;
  const back = document.createElement('button');
  back.className = 'demo-action';
  back.textContent = tr ? 'Adalara dön' : 'Back to islands';
  back.onclick = home;
  root.replaceChildren(message, back);
}
async function play(id: DemoIsland, run: Attempt | null) {
  const level = getLevelById(id)!;
  const next = DEMO_IDS[DEMO_IDS.indexOf(id) + 1];
  const fonts = loadHudFonts();
  const app = new Application();
  const progress = document.querySelector('progress')!;
  document.querySelector('#loading')!.textContent = islandName(level);
  await app.init({
    resizeTo: window,
    autoDensity: true,
    autoStart: false,
    preference: ['webgl'],
    background: '#4c8582',
    resolution: Math.min(2, window.devicePixelRatio || 1),
  });
  const art = await loadArt(
    '/art2d/manifest.json',
    level.layout2d!.image,
    {},
    {},
    'wren',
    undefined,
    (fraction) => {
      progress.value = fraction;
    },
    (manifest) => enemyArtKeys(manifest, runEnemyTypes(level)),
    { lazyTowerUpgrades: true, skipUnusedEnemyFronts: true },
  );
  await fonts;
  root.replaceChildren(app.canvas);
  const setup = setupFor(id, run?.seed ?? crypto.getRandomValues(new Uint32Array(1))[0]);
  let hero: HeroHud2D | null = null;
  let bar: AbilityBar2D | null = null;
  const guide = buildGuide(tr);
  const game: Game2D = new Game2D(app, art, level, {
    demo: true,
    watchBattle: watchWebBattle('demo', run?.handoff ? 'rescue' : 'normal'),
    beforeUndefendedWave: () => guide.guard(game),
    modifiers: setup.modifiers,
    resumeWorld: run?.handoff
      ? (events) => restoreRescue(level, setup, REVISION, run.handoff!, events)
      : undefined,
    hero: { heroId: 'wren', level: 1, seed: setup.seed },
    difficulty: 'normal',
    onMenu: home,
    onNext: next ? () => location.assign(entry(next)) : undefined,
    onEndPanel(shown) {
      bar?.setVisible(!shown);
      hero?.setVisible(!shown);
      if (shown)
        results(tr, run, game.world.exportReplay(), islandName(level), game.lossAdvice(),
          next ? entry(next) : undefined, art.manifest, level.waves.length, () => game.openCaptainCard());
    },
  });
  const desktop = isDesktopClient(new URLSearchParams(location.search));
  if (desktop) hero = createHeroHud2D(game, { desktop, files: heroArtFiles(), onAimStart: () => bar?.aim(null) });
  bar = mountAbilityBar2D(game, {
    desktop,
    art: abilityArtFiles(art.baseUrl),
    baseUrl: art.baseUrl,
    lead: hero ? { el: hero.el } : undefined,
    onAimStart: () => hero?.aim(null),
  });
  game.attachInput(app.canvas);
  const resize = () => game.resize(app.screen.width, app.screen.height);
  app.renderer.on('resize', resize);
  resize();
  const life = mapLifeLayer(game.map.world, game.map, game.layers, id, art.baseUrl);
  const ambient = mapAnimLayer(game.map.world, id, art.baseUrl, () => game.notifyQualityGrace(600));
  const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
  app.ticker.add((t) => {
    // Freeze the battle behind the rotation curtain, including a paused rescue.
    if (portrait.matches) return;
    const dt = t.deltaMS / 1000;
    game.frame(dt);
    guide.frame(game);
    const enabled = !reduced && game.qualityTier !== 'low';
    life?.update(enabled, game.stepper.paused, game.map.texelScale <= 1, dt, game.qualityTier);
    ambient?.update(enabled, game.stepper.paused, game.map.texelScale <= 1, dt, game.qualityTier, true);
    bar?.frame(dt);
    hero?.frame(dt);
  });
  if (run?.handoff) {
    game.stepper.paused = true;
    ready(tr, id, islandName(level), game.world.lives, game.world.gold, () => {
      game.stepper.resetAccumulator();
      game.stepper.paused = false;
    });
  }
  app.ticker.start();
  root.dataset.ready = id;
}
const id = new URLSearchParams(location.search).get('level');
const code = new URLSearchParams(location.search).get('rescue');
if (id === null && code === null) menu();
else if (code === null && !isDemoIsland(id))
  fail(tr ? 'Bu ada demoda yok.' : 'This island is outside the demo.');
else
  void start(isDemoIsland(id) ? id : null, code)
    .then((run) => play(run?.island ?? (id as DemoIsland), run))
    .catch((err) => {
      console.error(err);
      if (code !== null) return fail(tr ? 'Kurtarma bağlantısı açılamadı.' : 'Rescue link unavailable.');
      fail(tr ? 'Ada yüklenemedi.' : 'The island could not load.');
    });
