import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright';

const artifact = new URL('../index.html', import.meta.url);
const evidence = new URL('../evidence/', import.meta.url);
const dir = await mkdtemp(resolve(tmpdir(), 'percent-harbour-'));
const html = await readFile(artifact);
await writeFile(resolve(dir, 'index.html'), html);
await mkdir(evidence, { recursive: true });
const server = createServer(async (req, res) => {
  if (req.url !== '/') {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(await readFile(resolve(dir, 'index.html')));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = process.env.TEST_URL || 'http://127.0.0.1:' + server.address().port + '/';
const touchOptions = {
  viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1, hasTouch: true,
  isMobile: true, userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1'
};
const selectors = {
  grid: '.grid', cells: '#cells', prompt: '.prompt', submit: '#submit', forward: '#continue'
};
const click = (page, selector, touch = false) => page.locator(selector)[touch ? 'tap' : 'click']();
const screenshot = (page, name) => page.screenshot({ path: fileURLToPath(new URL(name, evidence)) });

async function instrument(context, fault = '') {
  await context.addInitScript(fault => {
    const Audio = window.AudioContext || window.webkitAudioContext;
    window.audioProbe = { created: 0, started: 0, context: null };
    if (Audio) {
      const nativeStart = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (...args) {
        window.audioProbe.started++;
        return nativeStart.apply(this, args);
      };
      window.AudioContext = class extends Audio {
        constructor() {
          super();
          window.audioProbe.created++;
          window.audioProbe.context = this;
        }
      };
    }
    if (fault === 'no-webgl') {
      const nativeContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type.startsWith('webgl') ? null : nativeContext.call(this, type, ...args);
      };
    } else if (fault === 'blocked') {
      Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Test', 'SecurityError'); } });
    } else if (fault === 'quota') {
      Storage.prototype.setItem = () => { throw new DOMException('Test', 'QuotaExceededError'); };
    } else if (fault) {
      localStorage.setItem('percent-harbour-v1', fault === 'corrupt' ? '{invalid' : '{"version":0,"sound":false,"completed":99}');
    }
  }, fault);
}

async function load(context, fault = '') {
  await instrument(context, fault);
  const requests = [];
  const errors = [];
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    requests.push(route.request().url());
    return route.request().isNavigationRequest() ? route.continue() : route.abort();
  });
  const response = await page.goto(url);
  assert.equal(response.status(), 200);
  assert.ok((await response.body()).equals(html), 'served HTML differs from tested artifact');
  await page.locator('#start').waitFor();
  assert.equal(await page.evaluate(() => window.audioProbe.created), 0);
  if (!fault) await reseed(page);
  return { page, requests, errors };
}

async function reseed(page) {
  await page.evaluate(() => {
    let seed = 38;
    Math.random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  });
}

async function visibleTargets(page, pairs) {
  for (const selector of pairs) {
    const rect = await page.locator(selector).boundingBox();
    assert.ok(rect.width >= 44 && rect.height >= 44, selector + ' target');
    assert.ok(rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= 1024 && rect.y + rect.height <= 768,
      selector + ' must be visible in default iPad landscape viewport');
  }
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 1024);
}

function numericLabel(label, originalOnly = false) {
  if (label.includes('/')) {
    const [n, d] = label.split('/').map(Number);
    return n / d;
  }
  if (label.includes('%') && !originalOnly) return Number(label.replace('%', '')) / 100;
  return Number(label.replace(/[%株]/g, '').trim());
}

async function selectCorrect(page, touch, checkNeutral = false) {
  const text = await page.locator(selectors.prompt).textContent();
  const raw = text.match(/\d+(?:[./]\d+)?%?/g);
  if (await page.locator(selectors.grid).count()) {
    let answer = numericLabel(raw[0], true);
    if (touch && answer > 0) {
      const box = await page.locator(selectors.grid).boundingBox();
      const y = Math.floor((answer - 1) / 10);
      const x = (answer - 1) % 10;
      await page.touchscreen.tap(box.x + 6 + (x + .5) * (box.width - 12) / 10,
        box.y + 6 + (y + .5) * (box.height - 12) / 10);
    } else {
      await page.locator(selectors.grid).press('Home');
      if (answer === 100) await page.keyboard.press('End');
      else {
        for (let tens = Math.floor(answer / 10); tens > 0; tens--) await page.keyboard.press('ArrowUp');
        for (let ones = answer % 10; ones > 0; ones--) await page.keyboard.press('ArrowRight');
      }
    }
    assert.equal(await page.locator('.grid span.filled').count(), answer);
    assert.equal(Number(await page.locator(selectors.cells).textContent()), answer);
    return;
  }
  if (checkNeutral) {
    const styles = await page.locator('.option').evaluateAll(options => options.map(option => {
      const css = getComputedStyle(option);
      const rect = option.getBoundingClientRect();
      return [css.color, css.backgroundColor, css.borderColor, css.boxShadow, css.opacity,
        Math.round(rect.width), rect.height, option.className, option.getAttribute('aria-pressed')];
    }));
    assert.deepEqual(styles[0], styles[1]);
    assert.deepEqual(styles[0], styles[2]);
  }
  const labels = await page.locator('.option span').allTextContents();
  const numbers = raw.map(label => numericLabel(label, false));
  const [a, b] = numbers;
  let wanted = a;
  if (text.includes('佔百分')) wanted = b / a;
  else if (text.includes('要送出')) wanted = a * b;
  else if (text.includes('增加')) wanted = a + a * b;
  else if (text.includes('減少')) wanted = a - a * b;
  const answer = labels.findIndex(label => Math.abs(numericLabel(label) - wanted) < .000001);
  assert.notEqual(answer, -1, text + ' ' + labels.join(','));
  if (touch) await click(page, '.option:nth-child(' + (answer + 1) + ')', true);
  else await page.keyboard.press(String(answer + 1));
  assert.equal(await page.locator('#loaded').textContent(), labels[answer]);
  return answer;
}

async function scenePoints(page) {
  await page.locator('#world-cargo').waitFor({ state: 'visible' });
  return page.evaluate(async () => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const cargo = document.querySelector('#world-cargo').getBoundingClientRect();
    const target = document.querySelector('#world-target').getBoundingClientRect();
    return {
      pickup: { x: cargo.x + cargo.width / 2, y: cargo.bottom + 8 },
      landing: { x: target.x + target.width / 2, y: target.top - 15 }
    };
  });
}

async function operate(page, touch, { keyboard = false, scene = false } = {}) {
  const action = page.locator('#cargo-action');
  const forward = page.locator(selectors.forward);
  assert.equal(await forward.isVisible(), false);
  assert.equal(await forward.isEnabled(), false);
  const initial = await page.locator('.amount').textContent();
  const total = initial.match(/已搬 0 \/ (\d+) 株/);
  let moved = 0;
  while (await action.isVisible()) {
    assert.ok(moved < 3);
    if (scene) {
      const { pickup, landing } = await scenePoints(page);
      await page.touchscreen.tap(pickup.x, pickup.y);
      assert.match(await action.textContent(), /接到|放到/);
      await page.touchscreen.tap(landing.x, landing.y);
    } else if (keyboard) {
      await action.press('Enter');
      assert.equal(await forward.isVisible(), false);
      await page.keyboard.press('Enter');
    } else {
      await click(page, '#cargo-action', touch);
      assert.equal(await forward.isVisible(), false);
      await click(page, '#cargo-action', touch);
    }
    moved++;
  }
  assert.equal(await forward.isVisible(), true);
  assert.equal(await forward.isEnabled(), true);
  assert.match(await page.locator('.interaction').textContent(), /現場操作完成/);
  if (total) {
    assert.ok(moved === 2 || moved === 3);
    const reported = await page.locator('.amount').textContent();
    assert.equal(reported, '已搬 ' + total[1] + ' / ' + total[1] + ' 株 · ' + moved + ' / ' + moved + ' 盤');
  } else {
    assert.equal(moved, 1);
  }
}

async function round(page, touch, options = {}) {
  const positions = new Set();
  for (let i = 0; i < 11; i++) {
    assert.equal(await page.locator('.taskbar span').last().textContent(), '任務 ' + (i + 1) + ' / 11');
    if (i === 0 && options.wrong) {
      await click(page, selectors.submit, touch);
      assert.match(await page.locator('.feedback.wrong').textContent(), /每 100 格/);
      await click(page, selectors.forward, touch);
      await click(page, '#hint', touch);
      assert.equal(await page.locator('#hint-box').isVisible(), true);
    }
    if (i === 1 && options.keyboard) {
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('#modal').isVisible(), true);
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator(selectors.cells).textContent(), '0');
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('#modal').isVisible(), false);
    }
    if (i === 2 && options.keyboard) {
      const grid = page.locator(selectors.grid);
      await grid.press('End');
      await page.keyboard.press('ArrowRight');
      assert.equal(await grid.getAttribute('aria-valuenow'), '100');
      await page.keyboard.press('Home');
      await page.keyboard.press('ArrowDown');
      assert.equal(await grid.getAttribute('aria-valuenow'), '0');
    }
    if (i >= 3 && options.evidence && positions.size < 3) {
      const selected = await selectCorrect(page, touch, true);
      positions.add(selected);
    } else {
      await selectCorrect(page, touch, options.checkNeutral);
    }
    if (options.keyboard) await page.locator(selectors.submit).press('Enter');
    else await click(page, selectors.submit, touch);
    assert.match(await page.locator('.feedback').textContent(), /計算正確/);
    if (options.evidence && [0, 3, 10].includes(i)) {
      await page.locator('#world-cargo').waitFor({ state: 'visible' });
      await screenshot(page, { 0: 'ipad-grid.png', 3: 'ipad-crate.png', 10: 'ipad-application.png' }[i]);
      await visibleTargets(page, ['#cargo-action', '#orbit-left', '#orbit-right']);
    }
    await operate(page, touch, { keyboard: options.keyboard, scene: options.scene });
    if (options.keyboard) await page.keyboard.press('Enter');
    else await click(page, selectors.forward, touch);
  }
  if (options.evidence) assert.equal(positions.size, 3);
  assert.match(await page.locator('#panel').textContent(),
    options.wrong ? /有 10 項一次答對/ : /有 11 項一次答對/);
  assert.equal(await page.locator('.station.done').count(), 3);
}

async function checkAudio(page, wrong) {
  await page.waitForFunction(() => audioProbe.context?.state === 'running' && audioProbe.context.currentTime > 0);
  assert.ok(await page.evaluate(minimum => audioProbe.started >= minimum, wrong ? 35 : 33));
}

async function screenshotsBeforeChoices(page) {
  const seen = new Set();
  for (let i = 0; i < 11; i++) {
    if (i >= 3) {
      const labels = await page.locator('.option span').allTextContents();
      const prompt = await page.locator(selectors.prompt).textContent();
      const [a, b] = prompt.match(/\d+(?:[./]\d+)?%?/g).map(label => numericLabel(label));
      const wanted = prompt.includes('佔百分') ? b / a : prompt.includes('要送出') ? a * b :
        prompt.includes('增加') ? a + a * b : prompt.includes('減少') ? a - a * b : a;
      const index = labels.findIndex(label => Math.abs(numericLabel(label) - wanted) < .000001);
      if (!seen.has(index)) {
        seen.add(index);
        await screenshot(page, 'neutral-position-' + (index + 1) + '.png');
      }
    }
    await selectCorrect(page, true, true);
    await click(page, selectors.submit, true);
    await operate(page, true);
    await click(page, selectors.forward, true);
  }
  assert.equal(seen.size, 3);
}

async function touchDrag(browser) {
  const context = await browser.newContext(touchOptions);
  const { page, errors } = await load(context);
  await click(page, '#start', true);
  const session = await context.newCDPSession(page);
  const grid = await page.locator(selectors.grid).boundingBox();
  const point = (x, y) => [{ x: Math.round(grid.x + grid.width * x), y: Math.round(grid.y + grid.height * y) }];
  const dispatch = (type, touchPoints = []) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
  await dispatch('touchStart', point(.2, .2));
  const first = Number(await page.locator(selectors.cells).textContent());
  assert.ok(first > 0);
  await dispatch('touchMove', point(.91, .93));
  const high = Number(await page.locator(selectors.cells).textContent());
  assert.ok(high > first);
  await dispatch('touchMove', point(.07, .07));
  await page.waitForFunction(previous => Number(document.querySelector('#cells').textContent) < previous, high, { timeout: 2000 });
  await dispatch('touchCancel');
  assert.equal(await page.locator(selectors.cells).textContent(), '0');
  assert.equal(await page.evaluate(() => scrollY), 0);
  await dispatch('touchStart', point(.49, .45));
  await dispatch('touchMove', point(.99, .99));
  await dispatch('touchEnd');
  assert.equal(await page.locator(selectors.cells).textContent(), '100');
  assert.deepEqual(errors, []);
  await context.close();
}

async function worldDrag(browser) {
  const context = await browser.newContext(touchOptions);
  const { page, errors } = await load(context);
  const canvas = page.locator('#harbour-3d');
  assert.equal(await canvas.isVisible(), true);
  const before = await canvas.screenshot();
  await click(page, '#orbit-right', true);
  const rotated = await canvas.screenshot();
  assert.ok(!before.equals(rotated), '3D orbit must change scene pixels');
  await click(page, '#start', true);
  const session = await context.newCDPSession(page);
  const dispatch = (type, point) => session.send('Input.dispatchTouchEvent', {
    type, touchPoints: point ? [{ x: Math.round(point.x), y: Math.round(point.y) }] : []
  });
  const covered = new Set();
  for (let i = 0; i < 11; i++) {
    await selectCorrect(page, true);
    await click(page, selectors.submit, true);
    const initial = await page.locator('.amount').textContent();
    assert.equal(await page.locator(selectors.forward).isEnabled(), false);
    while (await page.locator('#cargo-action').isVisible()) {
      const { pickup, landing } = await scenePoints(page);
      if (i === 0) {
        const stop = { x: pickup.x - 35, y: pickup.y + 24 };
        await dispatch('touchStart', pickup);
        await dispatch('touchMove', stop);
        await dispatch('touchCancel');
        await page.getByText(/物件已回到起點/).waitFor();
        assert.equal(await page.locator('.amount').textContent(), initial);
        await dispatch('touchStart', pickup);
        await dispatch('touchMove', stop);
        await dispatch('touchEnd');
        await page.getByText(/物件已回到起點/).waitFor();
        assert.equal(await page.locator('.amount').textContent(), initial);
      }
      const fresh = await scenePoints(page);
      await dispatch('touchStart', fresh.pickup);
      const action = page.getByRole('button', { name: /^(接到|放到)/ });
      await action.waitFor({ timeout: 2500 }).catch(async error => {
        error.message += ' (task ' + (i + 1) + ', ' + JSON.stringify(fresh) + ')';
        await screenshot(page, 'drag-debug.png');
        throw error;
      });
      await dispatch('touchMove', { x: (fresh.pickup.x + landing.x) / 2, y: (fresh.pickup.y + landing.y) / 2 });
      await dispatch('touchMove', landing);
      await dispatch('touchEnd');
      assert.notEqual(await page.locator('.amount').textContent(), initial);
    }
    covered.add((await page.locator('.taskbar span').first().textContent()));
    assert.equal(await page.evaluate(() => scrollY), 0);
    assert.equal(await page.locator(selectors.forward).isEnabled(), true);
    await click(page, selectors.forward, true);
  }
  assert.equal(covered.size, 3);
  assert.match(await page.locator('#panel').textContent(), /海港花園重開了/);
  assert.deepEqual(errors, []);
  await context.close();
}

let chrome;
let kit;
try {
  chrome = await chromium.launch();
  kit = await webkit.launch();
  const desktop = await chrome.newContext({ viewport: { width: 1440, height: 900 } });
  const { page, requests, errors } = await load(desktop);
  await screenshot(page, 'desktop-home.png');
  await click(page, '#help');
  assert.equal(await page.locator('#modal').isVisible(), true);
  await click(page, '#close-modal');
  await page.locator('#start').press('Enter');
  await page.waitForFunction(() => audioProbe.context?.state === 'running');
  await round(page, false, { keyboard: true, checkNeutral: true, wrong: true });
  await checkAudio(page, true);
  const audioBeforeMute = await page.evaluate(() => audioProbe.started);
  await click(page, '#sound');
  await page.locator('#again').press('Enter');
  assert.equal(await page.locator(selectors.cells).textContent(), '0');
  await click(page, selectors.submit);
  assert.equal(await page.evaluate(() => audioProbe.started), audioBeforeMute);
  await click(page, '#sound');
  await click(page, selectors.forward);
  await selectCorrect(page, false);
  await click(page, selectors.submit);
  assert.ok(await page.evaluate(previous => audioProbe.started > previous, audioBeforeMute));
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('percent-harbour-v1')).completed), 1);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  assert.equal(await page.locator('#modal').isVisible(), true);
  await click(page, '#close-modal');
  assert.equal(await page.locator('#cargo-action').isVisible(), true);
  await operate(page, false);
  assert.deepEqual(requests, [url]);
  assert.deepEqual(errors, []);
  await desktop.close();
  console.log('PASS Chromium ' + chrome.version() + ': 1440×900 keyboard, full round, wrong/hint, restart, mute/unmute, pause/blur, persistence, document-only HTTP');

  const tablet = await kit.newContext(touchOptions);
  const web = await load(tablet);
  await visibleTargets(web.page, ['#help', '#sound', '#start']);
  await screenshot(web.page, 'ipad-home.png');
  await click(web.page, '#start', true);
  await web.page.waitForFunction(() => audioProbe.context?.state === 'running');
  await visibleTargets(web.page, ['#pause', '[data-step="1"]', '[data-step="-10"]', selectors.submit, '#hint']);
  assert.equal(await web.page.locator('#harbour-3d').isVisible(), true);
  await round(web.page, true, { evidence: true, wrong: true, checkNeutral: true, scene: true });
  await checkAudio(web.page, true);
  await reseed(web.page);
  await click(web.page, '#again', true);
  await screenshotsBeforeChoices(web.page);
  await click(web.page, '#again', true);
  await web.page.setViewportSize({ width: 768, height: 1024 });
  await web.page.locator('#modal').waitFor();
  await screenshot(web.page, 'ipad-portrait-pause.png');
  await web.page.setViewportSize({ width: 1024, height: 768 });
  await click(web.page, '#close-modal', true);
  assert.equal(await web.page.locator(selectors.cells).textContent(), '0');
  assert.deepEqual(web.requests, [url]);
  assert.deepEqual(web.errors, []);
  await tablet.close();
  console.log('PASS WebKit ' + kit.version() + ': 1024×768 iPad-size touch, trusted first-tap audio, two full rounds (one by tapping each 3D object and target), screenshots for 3 neutral positions, rotation pause/continue');

  await touchDrag(chrome);
  console.log('PASS Chromium CDP touch: grid drag, quick reverse, cancellation restores input, boundaries, no scroll');
  await worldDrag(chrome);
  console.log('PASS Chromium CDP 3D: actual orbit changes pixels; full run with spatial drags; missed drops and pointercancel preserved progress');

  const fallback = await kit.newContext(touchOptions);
  const fallbackTest = await load(fallback, 'no-webgl');
  assert.equal(await fallbackTest.page.locator('#harbour-3d').isVisible(), false);
  assert.equal(await fallbackTest.page.locator('#harbour').isVisible(), true);
  await click(fallbackTest.page, '#start', true);
  await round(fallbackTest.page, true);
  assert.deepEqual(fallbackTest.errors, []);
  await fallback.close();
  console.log('PASS WebKit with WebGL unavailable: fallback controls complete all 11 tasks');

  for (const fault of ['blocked', 'quota', 'corrupt', 'legacy']) {
    const context = await kit.newContext({ viewport: { width: 1024, height: 768 } });
    const { page, errors } = await load(context, fault);
    assert.equal(await page.locator('#sound').textContent(), '音效開');
    assert.doesNotMatch(await page.locator('.footnote').textContent(), /99/);
    await click(page, '#sound');
    await click(page, '#start');
    await round(page, false);
    await click(page, '#again');
    assert.equal(await page.locator(selectors.cells).textContent(), '0');
    await click(page, '#sound');
    assert.deepEqual(errors, []);
    await context.close();
    console.log('PASS isolated WebKit storage scenario: ' + fault + ', sound toggles, full round, replay');
  }
} finally {
  await Promise.allSettled([chrome?.close(), kit?.close()]);
  await new Promise(resolve => server.close(resolve));
  await rm(dir, { recursive: true, force: true });
}
