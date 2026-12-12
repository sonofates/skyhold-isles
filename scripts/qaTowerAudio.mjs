// Chromium captures the actual 2D master after limiting. Use with qa/withPreview.py.
/* global window, document, AudioContext, localStorage, btoa */
import process from 'node:process';
import { Buffer } from 'node:buffer';
import { log } from 'node:console';
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const arg = (name) => process.argv.find((x) => x.startsWith('--' + name + '='))?.split('=')[1];
const base = arg('base') ?? 'http://127.0.0.1:4381';
const out = arg('out') ?? '/tmp/skyhold-audio';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript(() => {
  localStorage.setItem('skyhold_isles_music_v1', JSON.stringify({ v: 1, volume: 0 }));
  const create = AudioContext.prototype.createDynamicsCompressor;
  AudioContext.prototype.createDynamicsCompressor = function () {
    const master = create.call(this);
    const recorder = this.createScriptProcessor(2048, 2, 1);
    const data = [];
    master.connect(recorder);
    recorder.connect(this.destination);
    recorder.onaudioprocess = (e) => {
      if (!window.recording) return;
      const left = e.inputBuffer.getChannelData(0),
        right = e.inputBuffer.getChannelData(1);
      for (let i = 0; i < left.length; i++) data.push((left[i] + right[i]) / 2);
    };
    window.capture = () => {
      const pcm = new Int16Array(data.length);
      let energy = 0,
        peak = 0;
      for (let i = 0; i < data.length; i++) {
        const x = data[i];
        energy += x * x;
        peak = Math.max(peak, Math.abs(x));
        pcm[i] = Math.round(32767 * Math.min(1, Math.max(-1, x)));
      }
      const bytes = new Uint8Array(pcm.buffer);
      let str = '';
      for (let i = 0; i < bytes.length; i += 16384) str += String.fromCharCode(...bytes.subarray(i, i + 16384));
      return { rate: this.sampleRate, peak, rms: Math.sqrt(energy / data.length), pcm: btoa(str) };
    };
    return master;
  };
});
try {
  for (const level of ['i31', 'i38'])
    for (const speed of [1, 2]) {
      await page.goto(base + '/2d.html?lang=tr&level=' + level + '&desktop=1&hero=bran');
      await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, {
        timeout: 60000,
      });
      await page.mouse.click(5, 155);
      await page.waitForFunction(() => !!window.capture);
      await page.keyboard.press(String(speed));
      await page.waitForFunction((s) => window.__p0.state().speed === s, speed, { timeout: 4000 });
      await page.evaluate(() => {
        const p = window.__p0;
        p.setGold(99999);
        for (const [plot, type] of [
          'archer',
          'tesla',
          'cannon',
          'frost',
          'mortar',
          'ballista',
          'beacon',
          'barracks',
        ].entries()) {
          if (!p.replay.cmd({ k: 'build', plot, type })) throw Error('Cannot build ' + type);
        }
      });
      await page.waitForTimeout(700);
      const ids = await page.evaluate(() => {
        window.recording = true;
        return window.__p0.spec().towers.map((t) => t.id);
      });
      for (const id of ids) {
        assert(await page.evaluate((id) => window.__p0.replay.cmd({ k: 'upgrade', id }), id));
        await page.waitForTimeout(340);
      }
      await page.evaluate(() => window.__p0.replay.cmd({ k: 'wave' }));
      await page.waitForTimeout(5600);
      const { rate, peak, rms, pcm } = await page.evaluate(() => {
        window.recording = false;
        return window.capture();
      });
      const bytes = Buffer.from(pcm, 'base64');
      const hdr = Buffer.alloc(44);
      hdr.write('RIFF');
      hdr.writeUInt32LE(36 + bytes.length, 4);
      hdr.write('WAVEfmt ', 8);
      hdr.writeUInt32LE(16, 16);
      hdr.writeUInt16LE(1, 20);
      hdr.writeUInt16LE(1, 22);
      hdr.writeUInt32LE(rate, 24);
      hdr.writeUInt32LE(rate * 2, 28);
      hdr.writeUInt16LE(2, 32);
      hdr.writeUInt16LE(16, 34);
      hdr.write('data', 36);
      hdr.writeUInt32LE(bytes.length, 40);
      writeFileSync(out + '/' + level + '-' + speed + 'x.wav', Buffer.concat([hdr, bytes]));
      const state = await page.evaluate(() => {
        const s = window.__p0.state();
        return [s.speed, s.wave, s.enemies, s.ticks];
      });
      log(level, speed, JSON.stringify({ rate, peak, rms, seconds: bytes.length / 2 / rate, state }));
      assert(rms > 0.0001 && peak < 1 && state[0] === speed && state[1] >= 1);
    }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
