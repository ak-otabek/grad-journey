// Deterministic screenshots of every tour stop and the dashboard at the phone
// size, for pixel comparison before and after a rendering change.
//
//   KFUPM_TEST_URL=http://127.0.0.1:4800/ node app/tests/visual-shots.cjs <out-dir>
//   node app/tests/visual-shots.cjs --diff <dir-a> <dir-b>
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = process.env.KFUPM_TEST_URL || 'http://127.0.0.1:4771/';

async function capture(out) {
  fs.mkdirSync(out, {recursive: true});
  const browser = await chromium.launch({channel: 'msedge', headless: !!process.env.KFUPM_HEADLESS});
  const context = await browser.newContext({viewport: {width: 412, height: 915}, deviceScaleFactor: 2.625,
    isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
  const page = await context.newPage();
  page.setDefaultTimeout(90000);
  // Freeze wall-clock text so the dashboard clock reads the same in both runs.
  await page.addInitScript(() => {
    const fixed = new Date('2026-05-10T12:00:00+03:00').getTime();
    const RealDate = Date;
    globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [fixed])); } static now() { return fixed; } };
  });
  await page.goto(url);
  await page.waitForFunction(() => window.kfupmTour?.getState().worldReady);
  await page.locator('#sampleProfile').tap();
  await page.waitForFunction(() => document.body.dataset.phase === 'dashboard');
  await page.waitForTimeout(1500);
  await page.screenshot({path: path.join(out, '00-dashboard.png')});
  await page.locator('#startTour').tap();
  await page.waitForFunction(() => window.kfupmTour.getState().phase === 'tour');
  const keys = await page.evaluate(() => window.kfupmTour.getState().stops.map(s => s.key));
  for (const [i, key] of keys.entries()) {
    await page.evaluate(k => window.kfupmTour.seek(k), key);
    await page.waitForFunction(k => window.kfupmTour.getState().id === k && !window.kfupmTour.getState().travel.moving, key);
    if (await page.locator('#celebration').isVisible()) await page.keyboard.press('Escape');
    await page.waitForTimeout(700);
    await page.screenshot({path: path.join(out, String(i + 1).padStart(2, '0') + '-' + key + '.png')});
  }
  await browser.close();
}

async function diff(a, b) {
  const browser = await chromium.launch({channel: 'msedge', headless: true});
  const page = await browser.newPage();
  let worst = 0;
  for (const name of fs.readdirSync(a).filter(f => f.endsWith('.png'))) {
    if (!fs.existsSync(path.join(b, name))) { console.log(name, 'missing'); continue; }
    const result = await page.evaluate(async ([x, y]) => {
      const load = src => new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = src; });
      const [p, q] = await Promise.all([load(x), load(y)]);
      const read = img => { const c = new OffscreenCanvas(img.width, img.height); const g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, img.width, img.height).data; };
      const d1 = read(p), d2 = read(q);
      let changed = 0, max = 0, sum = 0;
      for (let i = 0; i < d1.length; i += 4) {
        const d = Math.max(Math.abs(d1[i] - d2[i]), Math.abs(d1[i + 1] - d2[i + 1]), Math.abs(d1[i + 2] - d2[i + 2]));
        if (d > 2) changed++;
        if (d > max) max = d;
        sum += d;
      }
      return {changedPct: +(100 * changed / (d1.length / 4)).toFixed(3), maxDiff: max, meanDiff: +(sum / (d1.length / 4)).toFixed(3)};
    }, ['data:image/png;base64,' + fs.readFileSync(path.join(a, name)).toString('base64'),
        'data:image/png;base64,' + fs.readFileSync(path.join(b, name)).toString('base64')]);
    worst = Math.max(worst, result.changedPct);
    console.log(name.padEnd(28), JSON.stringify(result));
  }
  await browser.close();
  console.log('worst changed %:', worst);
}

if (process.argv[2] === '--diff') diff(process.argv[3], process.argv[4]);
else capture(process.argv[2] || 'shots');
