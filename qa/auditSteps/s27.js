const r = {};
// build one tower, start a wave, then pause → restart (confirm dialog)
await S.page.evaluate(() => { const p = window.__p0; p.replay.cmd({ k: 'build', plot: 3, type: 'archer' }); p.replay.cmd({ k: 'wave' }); p.replay.step(60); });
await S.page.keyboard.press('Escape');
await S.sleep(700);
await S.page.click('[data-testid="pause2d-restart"]', { force: true });
await S.sleep(900);
await S.shot('c48-restart-confirm-tr-1280');
r.confirmText = await S.page.evaluate(() => document.querySelector('.pu-confirm')?.innerText ?? null);
r.confirmBtns = (await S.buttons()).filter((b) => /confirm|pause2d/.test(b.id ?? '')).map((b) => `${b.id}:${b.t}`);
// cancel with Escape → should return to pause menu, still paused
await S.page.keyboard.press('Escape');
await S.sleep(700);
r.afterCancel = { paused: (await S.cs()).paused, confirm: !!(await S.page.$('.pu-confirm')), pause: !!(await S.page.$('[data-testid="pause2d-resume"]')) };
await S.shot('c49-restart-cancel-tr-1280');
// pause → map
if (!(await S.page.$('[data-testid="pause2d-map"]'))) { await S.page.keyboard.press('Escape'); await S.sleep(600); }
await S.page.click('[data-testid="pause2d-map"]', { force: true });
await S.sleep(1000);
await S.shot('c50-quit-confirm-tr-1280');
r.quitConfirm = await S.page.evaluate(() => document.querySelector('.pu-confirm')?.innerText ?? null);
const yes = (await S.buttons()).find((b) => /confirm-yes|confirm-ok|confirm2d-yes|confirm/.test(b.id ?? '') && !/no|cancel/.test(b.id ?? ''));
r.yes = yes;
if (yes) await S.page.mouse.click(yes.x + yes.w / 2, yes.y + yes.h / 2);
await S.sleep(4000);
r.urlAfterQuit = S.page.url();
await S.shot('c51-after-quit-tr-1280');
r.text = (await S.text()).slice(0, 200);
return r;
