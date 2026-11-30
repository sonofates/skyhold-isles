// Captures Pixi's exact failed renderable in built or dev code, using Pixi's init hooks.
// Existing page: await probeBoot(page, base, 'level=l1c&quality=high&lang=en&dpr=1');
// Standalone: node qa/pass3Run.mjs --probe=pass3BootProbe --base=http://127.0.0.1:4482
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

export async function probeBoot(page, base = 'http://127.0.0.1:4482', query = 'level=l1c&quality=high&lang=en&dpr=1') {
  const out = 'docs/pass3/results/flow';
  const shots = 'docs/pass3/shots/flow';
  mkdirSync(out, { recursive: true });
  mkdirSync(shots, { recursive: true });
  const report = { url: `${base}/2d.html?${query}`, errors: [], console: [], failures: [] };
  const onError = error => report.errors.push({ message: error.message, stack: error.stack });
  const onConsole = message => {
    if (message.type() === 'error' || message.type() === 'warning') report.console.push({ type: message.type(), text: message.text() });
  };
  const onResponse = response => {
    if (response.status() >= 400) report.failures.push({ status: response.status(), url: response.url() });
  };
  page.on('pageerror', onError);
  page.on('console', onConsole);
  page.on('response', onResponse);
  await page.addInitScript(() => {
    const probe = window.__bootProbe = { renderFailures: [], renders: 0, versions: [], app: null, renderer: null };
    const describe = value => value ? {
      className: value.constructor?.name, uid: value.uid, label: value.label,
      pipe: value.renderPipeId, destroyed: value.destroyed,
      localDisplayStatus: value.localDisplayStatus, globalDisplayStatus: value.globalDisplayStatus,
      didViewUpdate: value.didViewUpdate, parent: value.parent?.label || value.parent?.constructor?.name,
      parentGroup: value.parentRenderGroup?.root?.label,
      blend: value.blendMode, groupBlend: value.groupBlendMode,
      alpha: value.alpha, groupAlpha: value.groupAlpha, tint: value.tint,
      children: value.children?.length,
      texture: value.texture?.source?.label, alphaMode: value.texture?.source?.alphaMode,
    } : null;
    window.__PIXI_APP_INIT__ = (app, version) => {
      probe.app = app;
      probe.versions.push({ kind: 'app', version });
      window.__PIXI_RENDERER_INIT__(app.renderer, version);
    };
    window.__PIXI_RENDERER_INIT__ = (renderer, version) => {
      if (probe.renderer === renderer) return;
      probe.renderer = renderer;
      probe.versions.push({ kind: 'renderer', version });
      const groups = renderer.renderGroup;
      const originalUpdate = groups._updateRenderGroups;
      const wrapped = new WeakSet();
      groups._updateRenderGroups = function (group) {
        const proto = Object.getPrototypeOf(group);
        if (!wrapped.has(proto)) {
          wrapped.add(proto);
          const update = proto.updateRenderable;
          proto.updateRenderable = function (renderable) {
            try {
              return update.call(this, renderable);
            } catch (error) {
              probe.renderFailures.push({
                message: String(error), stack: error.stack, at: performance.now(),
                renderable: describe(renderable), root: describe(this.root),
                pipes: Object.keys(this.instructionSet?.renderPipes || {}),
                structureDidChange: this.structureDidChange,
                ancestry: (() => {
                  const list = [];
                  for (let c = renderable; c && list.length < 12; c = c.parent) list.push(describe(c));
                  return list;
                })(),
              });
              throw error;
            }
          };
        }
        return originalUpdate.call(this, group);
      };
      const render = renderer.render;
      renderer.render = function (...args) { probe.renders++; return render.apply(this, args); };
    };
    probe.snapshot = () => {
      const nodes = [], blends = {}, pipes = {};
      const walk = node => {
        if (node.renderPipeId) {
          const key = `${node.renderPipeId}:${node.blendMode}/${node.groupBlendMode}`;
          blends[key] = (blends[key] || 0) + 1;
          pipes[node.renderPipeId] = (pipes[node.renderPipeId] || 0) + 1;
          if (nodes.length < 100 && node.visible && node.groupAlpha > 0) nodes.push(describe(node));
        }
        for (const child of node.children ?? []) walk(child);
      };
      if (probe.app?.stage) walk(probe.app.stage);
      const gl = probe.renderer?.gl;
      return {
        at: performance.now(), versions: probe.versions, renders: probe.renders,
        failures: probe.renderFailures, nodes, blends, pipes,
        rendererPipes: Object.keys(probe.renderer?.renderPipes || {}),
        rendererName: probe.renderer?.name, rendererType: probe.renderer?.type,
        glBlend: gl ? {
          enabled: gl.isEnabled(gl.BLEND), srcRGB: gl.getParameter(gl.BLEND_SRC_RGB), dstRGB: gl.getParameter(gl.BLEND_DST_RGB),
          srcAlpha: gl.getParameter(gl.BLEND_SRC_ALPHA), dstAlpha: gl.getParameter(gl.BLEND_DST_ALPHA),
        } : null,
        warmup: window.__p0?.textureWarmup?.(), state: window.__p0?.state?.(),
      };
    };
  });
  try {
    await page.goto(report.url, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await page.waitForFunction(() => window.__p0 && !document.getElementById('boot'), null, { timeout: 180000 });
    report.first = await page.evaluate(() => window.__bootProbe.snapshot());
    await page.screenshot({ path: `${shots}/boot-probe-first.jpg`, type: 'jpeg', quality: 75 });
    await page.waitForTimeout(4000);
    report.settled = await page.evaluate(() => window.__bootProbe.snapshot());
    if (report.settled.rendererName !== 'webgl') report.failures.push({ renderer: report.settled.rendererName });
    await page.screenshot({ path: `${shots}/boot-probe-settled.jpg`, type: 'jpeg', quality: 75 });
  } finally {
    report.finalDiagnostic = await page.evaluate(() => window.__bootProbe?.snapshot?.()).catch(error => ({ snapshotError: String(error) }));
    writeFileSync(`${out}/boot-probe.json`, JSON.stringify(report, null, 2));
    page.off('pageerror', onError);
    page.off('console', onConsole);
    page.off('response', onResponse);
  }
  return report;
}

if (process.argv.includes('--probe=pass3BootProbe') || process.argv[1]?.endsWith('/pass3BootProbe.mjs')) {
  const arg = (name, fallback) => process.argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    const report = await probeBoot(page, arg('base', 'http://127.0.0.1:4482'), arg('query', 'level=l1c&quality=high&lang=en&dpr=1'));
    console.log(JSON.stringify({ errors: report.errors, failedRenderables: report.settled?.failures, versions: report.settled?.versions }));
    process.exitCode = report.errors.length || report.failures.length ? 1 : 0;
  } finally {
    await browser.close();
  }
}
