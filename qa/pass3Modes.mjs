import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { I45 } from '../src/data/levels2d/i45.ts';
import { captureWardenDeath } from './pass3DeathShot.mjs';
const base = process.argv.find(a => a.startsWith('--base='))?.slice(7) ?? 'http://127.0.0.1:4482';
const out = 'docs/pass3/results/flow';
const shots = 'docs/pass3/shots/flow';
mkdirSync(out, { recursive: true });
mkdirSync(shots, { recursive: true });
const campaign = JSON.parse(readFileSync(`${out}/campaign.json`, 'utf8'));
if (!campaign.finalSave || campaign.islands?.length !== 46 || campaign.failures?.length || campaign.errors?.length) throw new Error('Modes requires a successful full campaign report');
const result = { errors: [], failures: [] };
let errorCount = 0;
const recordError = message => { errorCount++; if (result.errors.length < 100) result.errors.push(message); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.addInitScript(() => {
  window.__audioProbe = { starts: 0, states: [] };
  for (const name of ['createBufferSource', 'createOscillator']) {
    const original = BaseAudioContext.prototype[name];
    BaseAudioContext.prototype[name] = function (...args) {
      const node = original.apply(this, args);
      const start = node.start.bind(node);
      node.start = (...values) => {
        window.__audioProbe.starts++;
        if (!window.__audioProbe.states.includes(this.state)) window.__audioProbe.states.push(this.state);
        return start(...values);
      };
      return node;
    };
  }
});
page.on('pageerror', e => recordError(e.message));
page.on('console', m => { if (m.type() === 'error') recordError(m.text()); });
page.on('response', r => { if (r.status() >= 400) recordError(`${r.status()} ${r.url()}`); });
page.on('requestfailed', r => { if (r.failure()?.errorText !== 'net::ERR_ABORTED') recordError(`${r.failure()?.errorText} ${r.url()}`); });
const shot = name => page.screenshot({ path: `${shots}/${name}.jpg`, type: 'jpeg', quality: 65 });
const ready = () => page.waitForFunction(() => window.__p0?.state && !document.getElementById('boot'), null, { timeout: 180000 });
const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('skyhold_isles_progress2d_v1')).progress);
async function army() {
  await page.evaluate(() => {
    const p = window.__p0;
    if (p.state().paused) throw new Error('Battle is paused before the mode probe');
    p.setGold(100000);
    const types = ['archer', 'cannon', 'frost', 'tesla', 'mortar', 'ballista', 'barracks', 'beacon'];
    for (let plot = 0; plot < 40; plot++) {
      for (let t = 0; t < types.length; t++) if (p.replay.cmd({ k: 'build', plot, type: types[(plot + t) % types.length] })) break;
    }
    for (const t of p.state().towers) { p.replay.cmd({ k: 'upgrade', id: t.id }); p.replay.cmd({ k: 'upgrade', id: t.id }); }
    p.replay.probe(w => {
      w.lives = Math.max(w.lives, 20);
      if (w.waveSystem.canStartNextWave()) p.replay.cmd({ k: 'wave' });
    });
  });
}
try {
  await page.goto(`${base}/2d.html?title=1`);
  await page.evaluate(save => {
    localStorage.setItem('skyhold_isles_progress2d_v1', JSON.stringify(save));
    localStorage.setItem('skyhold2d_coach_v1', 'done');
    localStorage.setItem('skyhold_isles_story2d_seen_v1', JSON.stringify(save.ids.flatMap(id => [`${id}:intro`, `${id}:outro`])));
    localStorage.setItem('skyhold2d_chapter_cards_v1', JSON.stringify({ title: ['ch1','ch2','ch3','ch4','ch5'], done: ['ch1','ch2','ch3','ch4','ch5'] }));
  }, campaign.finalSave);
  await page.goto(`${base}/2d.html?lang=en`);
  await page.waitForSelector('[data-testid="campaign2d-go"]', { timeout: 120000 });
  await page.waitForTimeout(900);
  await shot('campaign-complete-card');
  await page.locator('[data-testid="campaign2d-go"]').click();
  await page.reload();
  await page.waitForSelector('[data-testid="worldmap2d"]');
  await page.waitForTimeout(900);
  result.campaignCardOnce = await page.locator('[data-testid="campaign2d"]').count() === 0;
  if (!result.campaignCardOnce) throw new Error('Campaign-complete card repeated after dismissal');
  // Use the player's stored language; ?lang= is intentionally a single-page QA override.
  await page.evaluate(() => localStorage.setItem('skyhold_isles_language_v1', 'tr'));
  await page.goto(`${base}/2d.html?screen=daily&lang=tr`);
  await page.waitForSelector('[data-testid="daily2d-start"]', { timeout: 120000 });
  result.dailyBefore = (await stored()).daily;
  result.dailyShown = await page.evaluate(() => {
    const pin = JSON.parse(localStorage.getItem('skyhold2d_daily_pin_v1') ?? '[]')[0];
    const text = document.querySelector('[data-testid="daily2d"]').textContent;
    const date = new Date(pin.day * 86400000).toLocaleDateString('tr-TR', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    return { day: pin.day, levelId: pin.levelId, date, dateVisible: text.includes(date) };
  });
  if (!Number.isSafeInteger(result.dailyShown.day) || !result.dailyShown.dateVisible) throw new Error('Daily sheet date does not match its pinned UTC day');
  await shot('daily-tr');
  await page.locator('[data-testid="daily2d-start"]').click({ force: true });
  await ready();
  await page.mouse.click(1270, 790);
  result.dailyUrl = page.url();
  result.dailyLocale = await page.evaluate(() => document.documentElement.lang);
  if (result.dailyLocale !== 'tr') throw new Error('Stored Turkish locale did not survive Daily navigation');
  const dailyParams = new URL(result.dailyUrl).searchParams;
  if (dailyParams.get('daily') !== '1' || dailyParams.get('dailyDay') !== String(result.dailyShown.day) || dailyParams.get('level') !== result.dailyShown.levelId) throw new Error('Daily launch URL lost the displayed island or day');
  await army();
  for (let n = 0; n < 240; n++) {
    const state = await page.evaluate(() => { window.__p0.replay.step(50); return window.__p0.state(); });
    if (state.outcome !== 'ongoing') { result.dailyOutcome = state.outcome; break; }
  }
  await page.waitForTimeout(700);
  result.dailyAfter = (await stored()).daily;
  result.dailyNote = await page.evaluate(() => window.__p0.state().end?.note);
  result.audio = await page.evaluate(() => window.__audioProbe);
  await shot('daily-win-tr');
  if (result.dailyOutcome !== 'won') throw new Error(`Daily did not finish with a win: ${result.dailyOutcome ?? 'timed out'}`);
  if (result.dailyAfter.total !== result.dailyBefore.total + 1) result.failures.push('Daily reward not recorded exactly once');
  if (!(result.audio.starts > 0) || !result.audio.states.includes('running')) result.failures.push('No audio source started in a running AudioContext');
  // Watch → Escape must restore the live result underneath its end panel (#5 in prior UI audit).
  const before = await page.evaluate(() => window.__p0.state());
  result.replayStarted = await page.evaluate(() => {
    const p = window.__p0;
    p.replay.probe(null);
    if (!p.replay.start()) return false;
    p.replay.step(2);
    return p.state().replay.playing && p.state().ticks > 0;
  });
  if (!result.replayStarted) throw new Error('Replay failed to start and advance');
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => window.__p0.state());
  result.replay = { before: { wave: before.wave, gold: before.gold, lives: before.lives }, after: { wave: after.wave, gold: after.gold, lives: after.lives }, dailyAfter: (await stored()).daily };
  if (before.wave !== after.wave || before.gold !== after.gold || before.lives !== after.lives) result.failures.push('Replay exit did not restore live result');
  if (result.replay.dailyAfter.total !== result.dailyAfter.total) result.failures.push('Replay duplicated Daily reward');
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto(`${base}/2d.html?level=i45&endless=1&lang=tr&quality=low`);
  await ready(); await army();
  const previousEndless = (await stored()).bestEndlessWaves.at(-1);
  const endlessTarget = I45.waves.length + 12;
  for (let n = 0; n < 240; n++) {
    const state = await page.evaluate(() => { window.__p0.replay.step(30); return window.__p0.state(); });
    if (state.outcome !== 'ongoing') throw new Error(`Endless ended before wave ${endlessTarget}: ${state.outcome}`);
    if (state.wave >= endlessTarget) {
      result.endlessState = { wave: state.wave, waveState: state.waveState, endless: state.endless, outcome: state.outcome, generatedWavesReached: state.wave - I45.waves.length };
      break;
    }
  }
  if (!result.endlessState?.endless) throw new Error(`Endless did not reach ${endlessTarget} waves within the probe limit`);
  await shot('endless-generated12-tr-phone');
  result.expectedEndlessSaved = await page.evaluate(previous => {
    const p = window.__p0;
    p.replay.probe(null);
    const state = p.state();
    const waveReached = state.wave + (state.waveState === 'betweenWaves' ? 1 : 0);
    p.menu();
    return Math.max(previous ?? 0, waveReached);
  }, previousEndless);
  await page.waitForSelector('[data-testid="worldmap2d"]', { timeout: 120000 });
  result.endlessSaved = (await stored()).bestEndlessWaves.at(-1);
  if (!Number.isFinite(result.endlessSaved) || result.endlessSaved !== result.expectedEndlessSaved) result.failures.push(`Endless quit saved ${result.endlessSaved}; expected ${result.expectedEndlessSaved}`);
  await page.setViewportSize({ width: 1280, height: 800 });
  result.death = await captureWardenDeath(page, base);
  await page.goto(`${base}/2d.html?towers=1&tier=3&lang=en&quality=high`);
  await ready(); await page.waitForTimeout(1500);
  result.towers = await page.evaluate(() => window.__p0.state().towers);
  for (const type of ['archer', 'cannon', 'frost', 'tesla', 'mortar', 'ballista', 'barracks', 'beacon']) {
    if (!result.towers.some(tower => tower.type === type && tower.tier === 3)) result.failures.push(`Tower showcase omitted tier III ${type}`);
  }
  await shot('all-towers');
  await page.goto(`${base}/2d.html?zoo=1&lang=en&quality=high`);
  await ready();
  await page.evaluate(() => window.__p0.replay.step(400));
  result.art = await page.evaluate(() => window.__p0.artcheck());
  await shot('all-enemies');
  if (result.art.filesMissing !== 0 || !(result.art.filesPresent > 0)) result.failures.push(`Zoo art invalid: ${result.art.filesMissing} missing, ${result.art.filesPresent} present`);
  // Human-style input spot check: follow the coach, build its suggested Archer, call a wave,
  // change speed, pause, confirm Restart. No command hook supplies these actions.
  await page.goto(`${base}/2d.html?level=l1c&coach=1&lang=tr`);
  await ready(); await page.waitForTimeout(500);
  const arrow = await page.evaluate(() => window.__p0.coach().arrow);
  await page.mouse.click(arrow.x, arrow.y + 10);
  await page.waitForTimeout(500);
  const token = await page.evaluate(() => {
    const a = window.__p0.coach().arrow;
    return window.__p0.state().ring.tokens.reduce((best, t) => !best || Math.hypot(t.x-a.x,t.y-a.y) < Math.hypot(best.x-a.x,best.y-a.y) ? t : best, null);
  });
  await shot('coach-archer-tr');
  await page.mouse.click(token.x, token.y);
  await page.waitForTimeout(300);
  if (!(await page.evaluate(() => window.__p0.state().towers.length))) await page.mouse.click(token.x, token.y);
  await page.waitForTimeout(500);
  result.coach = await page.evaluate(() => ({ coach: window.__p0.coach(), towers: window.__p0.state().towers, text: document.querySelector('[data-testid="coach2d-card"]').textContent }));
  if (result.coach.towers[0]?.type !== 'archer') result.failures.push('Coach did not guide the Archer build');
  const tapHud = async key => {
    const r = await page.evaluate(key => window.__p0.state().hud[key], key);
    await page.mouse.click(r.x + r.w/2, r.y + r.h/2);
  };
  await tapHud('horn'); await page.waitForTimeout(300);
  await tapHud('speed'); await page.waitForTimeout(150); await tapHud('speed');
  result.speedBeforeRestart = await page.evaluate(() => window.__p0.state().speed);
  await page.keyboard.press('Escape');
  await page.locator('[data-testid="pause2d-restart"]').click({ force: true });
  await page.waitForTimeout(400);
  result.confirmFocus = await page.evaluate(() => document.activeElement.dataset.testid);
  await shot('restart-confirm-tr');
  await page.locator('[data-testid="confirm-restart-yes"]').click({ force: true });
  await page.waitForTimeout(500);
  result.afterRestart = await page.evaluate(() => ({ speed: window.__p0.state().speed, towers: window.__p0.state().towers.length, wave: window.__p0.state().wave }));
  if (result.speedBeforeRestart !== 3 || result.afterRestart.speed !== 1 || result.afterRestart.towers !== 0) result.failures.push('Restart state/speed regression');
  // A completed save still offers the real New game flow, with its safe default and a backup.
  await page.goto(`${base}/2d.html?title=1&lang=tr`);
  await page.waitForFunction(() => window.__title?.state().phase === 'tap');
  await page.keyboard.press('Enter');
  await page.waitForSelector('[data-testid="title2d-continue"]');
  await page.waitForTimeout(500);
  await page.locator('[data-testid="title2d-new"]').click();
  await page.waitForSelector('[data-testid="confirm-newgame-yes"]');
  if (await page.evaluate(() => document.activeElement.dataset.testid) !== 'confirm-newgame-no') throw new Error('New game did not focus the safe answer');
  await page.locator('[data-testid="confirm-newgame-yes"]').click();
  await page.waitForSelector('[data-testid="worldmap2d"]');
  await page.waitForTimeout(900);
  result.newGame = await page.evaluate(() => ({
    progress: JSON.parse(localStorage.getItem('skyhold_isles_progress2d_v1'))?.progress ?? null,
    coach: localStorage.getItem('skyhold2d_coach_v1'),
    story: localStorage.getItem('skyhold_isles_story2d_seen_v1'),
    backupComplete: JSON.parse(localStorage.getItem('skyhold_isles_progress2d_reset_backup'))?.progress?.campaignComplete === true,
    unlockedNodes: [...document.querySelectorAll('.pu-node:not(.locked)')].map(node => node.dataset.testid),
  }));
  if ((result.newGame.progress?.unlockedLevelIndex ?? 0) !== 0 || result.newGame.progress?.clears.some(n => n > 0) || result.newGame.coach || result.newGame.story || !result.newGame.backupComplete || result.newGame.unlockedNodes.join() !== 'map2d-island-l1c') throw new Error('New game did not preserve its backup and reset campaign/tutorial/story state');
  await shot('new-game-map-tr');
} catch (e) { result.failures.push(String(e)); await shot('modes-failure').catch(() => {}); }
finally { await browser.close(); result.errorCount = errorCount; writeFileSync(`${out}/modes.json`, JSON.stringify(result, null, 2)); }
console.log(JSON.stringify(result));
process.exitCode = result.errors.length || result.failures.length ? 1 : 0;
