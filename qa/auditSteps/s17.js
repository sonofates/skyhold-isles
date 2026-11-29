const r = {};
await S.page.click('[data-testid="pause2d-settings"]', { force: true });
await S.sleep(1000);
await S.shot('c28-pause-settings-tr-1280');
r.audit = await S.audit();
r.closeBtn = (await S.buttons()).filter((b) => /close|kapat/i.test(b.id ?? '') || /Kapat/.test(b.t));
await S.page.keyboard.press('Escape');
await S.sleep(800);
r.afterEsc = { paused: (await S.cs()).paused, pauseMenu: !!(await S.page.$('[data-testid="pause2d-resume"]')), settings: !!(await S.page.$('[data-testid="settings2d-close"]')) };
await S.shot('c29-after-esc-settings-tr-1280');
await S.page.click('[data-testid="pause2d-resume"]', { force: true }).catch((e) => (r.resumeErr = String(e)));
await S.sleep(600);
r.afterResume = await S.cs();
// speed button cycles
const sp = await S.page.evaluate(() => window.__p0.state().buttons.speed);
const speeds = [];
for (let i = 0; i < 3; i++) {
  await S.page.mouse.click(sp.x, sp.y);
  await S.sleep(300);
  speeds.push((await S.cs()).speed);
}
r.speeds = speeds;
await S.shot('c30-speed-tr-1280');
return r;
