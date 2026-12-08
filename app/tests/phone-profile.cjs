// Profiles the app on a throttled low-end phone profile (Moto G15 class:
// 412x915 CSS px at DPR 2.625, 6x CPU slowdown, ~10 Mbps / 100 ms network).
//
//   KFUPM_TEST_URL=http://127.0.0.1:4800/ node app/tests/phone-profile.cjs [out.json]
//
// Optional: KFUPM_PROFILE_SHOTS=<dir> saves screenshots at fixed stops,
// KFUPM_HEADLESS=1 runs headless, KFUPM_CPU=<rate> changes the CPU slowdown,
// KFUPM_GPU=swiftshader renders on the CPU (a rough proxy for a weak GPU).
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = process.env.KFUPM_TEST_URL || 'http://127.0.0.1:4771/';
const outFile = process.argv[2];
const shots = process.env.KFUPM_PROFILE_SHOTS;
const cpu = Number(process.env.KFUPM_CPU || 6);

// Records every animation frame and long task from page start.
function recorder() {
  const frames = [];
  const longTasks = [];
  const gpu = [];
  window.__profile = {frames, longTasks, gpu, marks: {}};
  // GPU time between consecutive animation frames on every WebGL2 context.
  const contexts = [];
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const gl = getContext.call(this, type, ...rest);
    if (gl && type === 'webgl2' && !contexts.some(c => c.gl === gl)) {
      const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
      if (ext) contexts.push({gl, ext, open: null, pending: []});
    }
    return gl;
  };
  function timeGpu(t) {
    let total = 0, any = false;
    for (const c of contexts) {
      const {gl, ext} = c;
      if (gl.isContextLost()) continue;
      if (c.open) { gl.endQuery(ext.TIME_ELAPSED_EXT); c.pending.push([t, c.open]); c.open = null; }
      while (c.pending.length && gl.getQueryParameter(c.pending[0][1], gl.QUERY_RESULT_AVAILABLE)) {
        const [at, q] = c.pending.shift();
        if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) gpu.push([at, gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6]);
        gl.deleteQuery(q);
      }
      c.open = gl.createQuery();
      gl.beginQuery(ext.TIME_ELAPSED_EXT, c.open);
    }
  }
  const tick = t => { frames.push(t); timeGpu(t); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  try {
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) longTasks.push([entry.startTime, entry.duration]);
    }).observe({type: 'longtask', buffered: true});
  } catch {}
}

const stats = (gaps) => {
  if (!gaps.length) return {frames: 0};
  const sorted = [...gaps].sort((a, b) => a - b);
  const pick = q => +sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))].toFixed(1);
  const total = gaps.reduce((a, b) => a + b, 0);
  return {frames: gaps.length, fps: +(1000 * gaps.length / total).toFixed(1), median: pick(.5), p95: pick(.95),
    max: +sorted[sorted.length - 1].toFixed(1), over50: gaps.filter(g => g > 50).length, over100: gaps.filter(g => g > 100).length};
};

async function main() {
  const gpuArgs = process.env.KFUPM_GPU === 'swiftshader' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [];
  const browser = await chromium.launch({channel: 'msedge', headless: !!process.env.KFUPM_HEADLESS, args: gpuArgs});
  const context = await browser.newContext({
    viewport: {width: 412, height: 915}, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; moto g15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(120000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', {rate: cpu});
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', {cacheDisabled: true});
  await cdp.send('Network.emulateNetworkConditions', {offline: false, latency: 100,
    downloadThroughput: 10e6 / 8, uploadThroughput: 5e6 / 8});
  await cdp.send('Emulation.setEmulatedMedia', {features: [{name: 'prefers-reduced-transparency', value: 'no-preference'},
    {name: 'prefers-reduced-motion', value: 'no-preference'}]});
  await page.addInitScript(recorder);

  const now = () => page.evaluate(() => performance.now());
  const gapsBetween = (from, to) => page.evaluate(([a, b]) => {
    const f = window.__profile.frames.filter(t => t >= a && t <= b);
    return f.slice(1).map((t, i) => t - f[i]);
  }, [from, to]);
  // Frame pacing plus GPU milliseconds per rendered frame (frames with real GPU work only).
  const seg = async (a, b) => {
    const [gaps, gpu] = await page.evaluate(([a, b]) => {
      const f = window.__profile.frames.filter(t => t >= a && t <= b);
      const sum = new Map();
      for (const [t, ms] of window.__profile.gpu) if (t >= a && t <= b) sum.set(t, (sum.get(t) || 0) + ms);
      return [f.slice(1).map((t, i) => t - f[i]), [...sum.values()].filter(ms => ms > .15)];
    }, [a, b]);
    const g = [...gpu].sort((x, y) => x - y);
    const q = p => g.length ? +g[Math.min(g.length - 1, Math.floor(g.length * p))].toFixed(2) : null;
    return {...stats(gaps), gpuFrames: g.length, gpuMedian: q(.5), gpuP95: q(.95)};
  };
  const longTasksBetween = (from, to) => page.evaluate(([a, b]) =>
    window.__profile.longTasks.filter(([s]) => s >= a && s <= b).map(([s, d]) => Math.round(d)), [from, to]);
  const heap = () => cdp.send('Runtime.getHeapUsage').then(h => +(h.usedSize / 1048576).toFixed(1)).catch(() => null);
  const shot = async name => { if (shots) { fs.mkdirSync(shots, {recursive: true}); await page.screenshot({path: path.join(shots, name + '.png')}); } };
  // Forces 45 redraws of the current view to measure steady-state frame cost.
  const steady = async () => {
    const a = await now();
    await page.evaluate(async () => { for (let i = 0; i < 45; i++) { window.dispatchEvent(new Event('resize')); await new Promise(r => requestAnimationFrame(r)); } });
    await page.waitForTimeout(300);
    return seg(a + 1, await now());
  };
  const settle = () => page.waitForFunction(() => !window.kfupmTour.getState().travel.moving);
  // KFUPM_CPUPROFILE=1 prints the hottest functions (self time) for each segment.
  const profiling = !!process.env.KFUPM_CPUPROFILE;
  if (profiling) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', {interval: 500}); }
  const profileStart = () => profiling && cdp.send('Profiler.start');
  const profileStop = async label => {
    if (!profiling) return;
    const {profile} = await cdp.send('Profiler.stop');
    const self = new Map();
    const byId = new Map(profile.nodes.map(n => [n.id, n]));
    const counts = new Map();
    for (const id of profile.samples) counts.set(id, (counts.get(id) || 0) + 1);
    const dt = (profile.endTime - profile.startTime) / 1000 / profile.samples.length;
    for (const [id, c] of counts) {
      const f = byId.get(id).callFrame;
      const key = `${f.functionName || '(anon)'} ${f.url.split('/').pop()}:${f.lineNumber + 1}`;
      self.set(key, (self.get(key) || 0) + c * dt);
    }
    if (process.env.KFUPM_STACK) {
      const parent = new Map();
      for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
      const stacks = new Map();
      for (const [id, c] of counts) {
        if (byId.get(id).callFrame.functionName !== process.env.KFUPM_STACK) continue;
        const chain = [];
        for (let p = parent.get(id), i = 0; p && i < 9; p = parent.get(p), i++) {
          const f = byId.get(p).callFrame; chain.push(`${f.functionName}:${f.lineNumber + 1}`);
        }
        const key = chain.join(' < ');
        stacks.set(key, (stacks.get(key) || 0) + c * dt);
      }
      for (const [k, v] of [...stacks].sort((a, b) => b[1] - a[1]).slice(0, 4)) console.log(`  [${v.toFixed(0)}ms] ${k}`);
    }
    const top = [...self].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${v.toFixed(0)}ms ${k}`);
    console.log(`--- ${label} (${((profile.endTime - profile.startTime) / 1000).toFixed(0)} ms)\n  ` + top.join('\n  '));
  };
  const r = {url, cpu, gpu: process.env.KFUPM_GPU || 'hardware', date: new Date().toISOString(), load: {}, phases: {}, moves: [], errors};

  // Cold load.
  await profileStart();
  await page.goto(url, {waitUntil: 'commit'});
  await page.waitForFunction(() => !document.getElementById('sampleProfile')?.disabled);
  r.load.signInReady = Math.round(await now());
  await page.waitForFunction(() => document.getElementById('earth')?.dataset.texture === 'loaded');
  r.load.earthTexture = Math.round(await now());
  await page.waitForFunction(() => window.kfupmTour?.getState().worldReady);
  r.load.worldReady = Math.round(await now());
  await profileStop('load to worldReady');
  await profileStart();
  r.load.welcomeLongTasks = await longTasksBetween(0, r.load.worldReady);
  // Wait for warm-up (idle callback + shader compile) to finish: 1.5 s without a long task.
  const warmStart = await now();
  await page.waitForFunction(() => {
    const last = window.__profile.longTasks.at(-1);
    return performance.now() - (last ? last[0] + last[1] : 0) > 1500;
  }, null, {polling: 250});
  r.load.quietAfterWarm = Math.round(await now());
  await profileStop('warm-up');
  r.load.warmLongTasks = await longTasksBetween(warmStart - 1, r.load.quietAfterWarm);
  r.phases.welcomeIdle = (await seg(r.load.quietAfterWarm - 1400, r.load.quietAfterWarm));
  r.heapWelcome = await heap();
  await shot('01-welcome');

  // Earth-to-campus intro.
  await profileStart();
  const introStart = await now();
  await page.locator('#sampleProfile').tap();
  await page.waitForFunction(() => document.body.dataset.phase === 'dashboard', null, {timeout: 120000});
  const introEnd = await now();
  await profileStop('intro');
  r.phases.intro = {ms: Math.round(introEnd - introStart), ...(await seg(introStart, introEnd)),
    longTasks: await longTasksBetween(introStart, introEnd)};
  await page.waitForTimeout(1500);
  await shot('02-dashboard');

  // Dashboard pan: drag across the map for ~2 s.
  const box = await page.locator('#dashboardMapSpace').boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const panStart = await now();
  await page.mouse.move(cx - 80, cy);
  await page.mouse.down();
  for (let i = 0; i <= 40; i++) { await page.mouse.move(cx - 80 + i * 4, cy + Math.sin(i / 6) * 20); await page.waitForTimeout(40); }
  await page.mouse.up();
  await page.waitForTimeout(600);
  const panEnd = await now();
  r.phases.dashboardPan = {...(await seg(panStart, panEnd)), longTasks: await longTasksBetween(panStart, panEnd),
    calls: (await page.evaluate(() => window.kfupmTour.getState().callCount))};
  // Return the map to its home pose so later screenshots match.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator('#recenter').evaluate(b => b.click()).catch(() => {});
  await page.waitForTimeout(800);

  // Start Tour.
  const tourStart = await now();
  await page.locator('#startTour').tap();
  await page.waitForFunction(() => window.kfupmTour.getState().phase === 'tour');
  await settle();
  await page.waitForTimeout(1200);
  const tourEnd = await now();
  r.phases.startTour = {...(await seg(tourStart, tourEnd)), longTasks: await longTasksBetween(tourStart, tourEnd)};
  const state = await page.evaluate(() => window.kfupmTour.getState());
  r.gate = {steady: await steady(), calls: state.callCount, triangles: state.triangles, programs: (await page.evaluate(() => window.kfupmTour.programs())).length};
  await shot('03-gate');

  // Walk every stop with #next.
  for (let guard = 0; guard < 20; guard++) {
    const from = (await page.evaluate(() => window.kfupmTour.getState().id));
    if (await page.locator('#celebration').isVisible()) {
      const t0 = await now();
      await page.locator('#celebrationOpen').tap();
      await page.locator('#celebrationNext').waitFor({state: 'visible'});
      await page.waitForTimeout(1200);
      await shot('06-celebration');
      const t1 = await now();
      r.moves.push({from, to: 'celebration-open', ...(await seg(t0, t1)), longTasks: await longTasksBetween(t0, t1)});
      const t2 = await now();
      await page.locator('#celebrationNext').tap();
      await page.waitForFunction(() => !document.getElementById('celebration').open);
      await settle();
      await page.waitForTimeout(700);
      const t3 = await now();
      r.moves.push({from: 'celebration', to: await page.evaluate(() => window.kfupmTour.getState().id), ...(await seg(t2, t3)), longTasks: await longTasksBetween(t2, t3)});
      break; // The certificate returns to the dashboard.
    }
    if (await page.locator('#panel').isVisible()) break;
    await profileStart();
    const t0 = await now();
    await page.locator('#next').tap();
    await page.waitForTimeout(80);
    await settle();
    await page.waitForTimeout(500);
    const t1 = await now();
    const s = await page.evaluate(() => window.kfupmTour.getState());
    await profileStop(from + ' -> ' + s.id);
    r.moves.push({from, to: s.id, ms: Math.round(t1 - t0), ...(await seg(t0, t1)), longTasks: await longTasksBetween(t0, t1), calls: s.callCount, triangles: s.triangles});
    if (s.id === 'seat') { r.stadium = {steady: await steady(), calls: s.callCount, triangles: s.triangles}; await shot('04-seat'); }
    if (s.id === 'stage-approach') await shot('05-stage-approach');
    if (s.id === from && !(await page.locator('#celebration').isVisible())) break;
  }
  await shot('07-end');
  const all = r.moves.filter(m => m.frames);
  const gaps = all.map(m => m.max);
  r.summary = {
    load: r.load.worldReady, introP95: r.phases.intro.p95, introMax: r.phases.intro.max, introFps: r.phases.intro.fps,
    panFps: r.phases.dashboardPan.fps, panP95: r.phases.dashboardPan.p95, startTourMax: r.phases.startTour.max,
    walkMedianFps: +(all.reduce((a, m) => a + m.fps, 0) / all.length).toFixed(1), walkWorstGap: Math.max(...gaps),
    gateGpu: r.gate.steady.gpuMedian, gateFps: r.gate.steady.fps, seatGpu: r.stadium?.steady.gpuMedian, seatFps: r.stadium?.steady.fps, introGpu: r.phases.intro.gpuP95, panGpu: r.phases.dashboardPan.gpuMedian,
    walkP95Mean: +(all.reduce((a, m) => a + m.p95, 0) / all.length).toFixed(1),
  };
  r.heapEnd = await heap();
  r.programs = (await page.evaluate(() => window.kfupmTour.programs())).length;
  await browser.close();
  const text = JSON.stringify(r, null, 1);
  if (outFile) fs.writeFileSync(outFile, text);
  console.log(JSON.stringify(r.summary));
  console.log(JSON.stringify({load: r.load, phases: r.phases, gate: r.gate, stadium: r.stadium, heap: [r.heapWelcome, r.heapEnd], errors}, null, 0));
  for (const m of r.moves) console.log(`${m.from} -> ${m.to}: fps ${m.fps} p95 ${m.p95} max ${m.max} long ${JSON.stringify(m.longTasks)}`);
}
main().catch(e => { console.error(e); process.exit(1); });
