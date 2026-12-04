import path from 'node:path';
import fs from 'node:fs/promises';
import { startPreview } from './lib/preview.mjs';
import { chromium } from 'playwright';

const SCENE_IDS = ['s01', 's02', 's03', 's04', 's05', 's06', 's07', 's08', 's09', 's10', 's11'];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function main() {
  const preview = await startPreview();
  const BASE_URL = preview.url;

  const results = [];
  const consoleErrors = [];
  let browser;
  let page;

  try {
    browser = await chromium.launch();
    page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`console.error: ${msg.text()}`);
    });
    page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));

    // 1. No console errors through all 11 scenes.
    for (const sceneId of SCENE_IDS) {
      await page.goto(`${BASE_URL}/?qa=1&scene=${sceneId}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(250);
    }
    results.push({ name: '11 scenes load without console errors', pass: consoleErrors.length === 0 });

    // 2. S03 map, popover, base map toggle, reset, hotkeys.
    await page.goto(`${BASE_URL}/?qa=1&scene=s03`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);

    const mapFrame = page.getByTestId('map-frame');
    assert(await mapFrame.isVisible(), 'map frame is not visible');
    assert(await page.getByTestId('edge-chip-itf').isVisible(), 'ITF edge chip missing');
    assert(await page.getByTestId('edge-chip-psel').isVisible(), 'PSEL edge chip missing');
    assert(await page.getByTestId('fleet-card').isVisible(), 'fleet card missing');
    assert(await page.getByTestId('activity-card').isVisible(), 'activity card missing');
    results.push({ name: 'S03 map frame, edge chips, fleet and activity cards render', pass: true });

    // TPS3R 1 has no truck chip parked on it, so the marker is directly clickable.
    const pointMarker = page
      .locator('.leaflet-overlay-pane path[fill-opacity="0.9"]')
      .nth(1);
    await pointMarker.click({ force: true });
    await page.waitForTimeout(300);
    const popupVisible = await page.locator('.leaflet-popup').isVisible();
    const popupText = popupVisible ? await page.locator('.leaflet-popup').innerText() : '';
    assert(popupVisible, 'point popover did not open');
    assert(/Keterisian/.test(popupText), 'point popover has no fill content');
    results.push({ name: 'sensor point popover opens', pass: true });

    const baseMapToggle = page.getByTestId('layer-peta-dasar');
    assert((await baseMapToggle.getAttribute('aria-pressed')) === 'false', 'base map default is not off');
    assert((await page.locator('.leaflet-tile').count()) === 0, 'tile layer exists while base map is off');
    await baseMapToggle.click();
    await page.waitForTimeout(1200);
    assert((await baseMapToggle.getAttribute('aria-pressed')) === 'true', 'base map toggle did not turn on');
    assert((await page.locator('.leaflet-tile').count()) > 0, 'no OSM tiles after enabling base map');
    assert(
      (await page.locator('.basemap-tiles-dark').count()) > 0,
      'dark tile filter class missing',
    );
    await baseMapToggle.click();
    await page.waitForTimeout(600);
    assert((await page.locator('.leaflet-tile').count()) === 0, 'tiles remain after disabling base map');
    results.push({ name: 'Peta dasar toggle (off -> on -> off)', pass: true });

    const overlayPath = page.locator('.leaflet-overlay-pane svg path').first();
    const widthBefore = (await overlayPath.boundingBox())?.width ?? 0;
    await page.getByTestId('map-zoom-in').click();
    await page.getByTestId('map-zoom-in').click();
    await page.waitForTimeout(500);
    const widthZoomed = (await overlayPath.boundingBox())?.width ?? 0;
    assert(widthZoomed > widthBefore + 10, 'zoom in did not change the map view');
    await page.getByTestId('map-reset').click();
    await page.waitForTimeout(700);
    const widthReset = (await overlayPath.boundingBox())?.width ?? 0;
    assert(Math.abs(widthReset - widthBefore) <= 8, 'Reset peta did not restore the fitted view');
    results.push({ name: 'Reset peta restores fitBounds', pass: true });

    // 3. 1366x768: page stays fixed, only the right column scrolls.
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(`${BASE_URL}/?qa=1&scene=s03`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const layout = await page.evaluate(() => {
      const column = document.querySelector('[data-testid="right-column"]');
      if (!column) return null;
      const before = column.scrollTop;
      column.scrollTop = column.scrollHeight;
      return {
        pageOverflowY: document.documentElement.scrollHeight - window.innerHeight,
        pageOverflowX: document.documentElement.scrollWidth - window.innerWidth,
        columnScrollable: column.scrollHeight > column.clientHeight + 1,
        scrolled: column.scrollTop > before,
      };
    });
    assert(layout, 'right column is missing');
    assert(layout.pageOverflowY <= 1, `page scrolls vertically by ${layout.pageOverflowY}px`);
    assert(layout.pageOverflowX <= 1, `page scrolls horizontally by ${layout.pageOverflowX}px`);
    assert(layout.columnScrollable, 'right column is not scrollable at 1366x768');
    assert(layout.scrolled, 'right column did not scroll internally');
    assert(await page.locator('header').isVisible(), 'header is not visible at 1366x768');
    results.push({ name: '1366x768 layout: fixed page, internal column scroll', pass: true });

    // Hotkeys: 3, H, R, T.
    await page.goto(`${BASE_URL}/?qa=1&scene=s01`, { waitUntil: 'networkidle' });
    await page.keyboard.press('3');
    await page.waitForTimeout(300);
    const activeChip = await page.locator('[aria-current="page"]').innerText();
    assert(activeChip.includes('03'), `hotkey 3 did not select S03 (got ${activeChip})`);
    await page.keyboard.press('h');
    await page.waitForTimeout(200);
    assert((await page.locator('header').count()) === 0, 'H did not hide chrome');
    await page.keyboard.press('h');
    await page.waitForTimeout(200);
    assert((await page.locator('header').count()) === 1, 'H did not restore chrome');
    await page.keyboard.press('t');
    await page.waitForTimeout(200);
    const lightTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    assert(lightTheme === 'light', `T did not switch to light (got ${lightTheme})`);
    await page.keyboard.press('t');
    await page.waitForTimeout(200);
    const darkTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    assert(darkTheme === 'dark', `T did not switch back to dark (got ${darkTheme})`);

    await page.keyboard.press('Space');
    await page.waitForTimeout(1400);
    const clockRunning = await page.locator('header').innerText();
    await page.keyboard.press('r');
    await page.waitForTimeout(400);
    const clockReset = await page.locator('header').innerText();
    assert(/08:00 WIB/.test(clockReset), `R did not reset the sim clock (got ${clockReset})`);
    assert(clockRunning !== clockReset, 'sim clock did not advance before R');
    results.push({ name: 'hotkeys 3, H, R, T', pass: true });

    assert(consoleErrors.length === 0, `console errors: ${consoleErrors.join(' | ')}`);
  } catch (error) {
    let detail = {};
    if (page) {
      detail = await page.evaluate(() => {
        const state = window.__sim?.getState?.();
        return { store: state ? { point: state.points.find((point) => point.name === 'TPS3R 1'), tasks: state.tasks, reports: state.reports, clock: { running: state.clock.running, speed: state.clock.speed }, lastEvent: state.lastEvent } : 'window.__sim unavailable', testIds: [...document.querySelectorAll('[data-testid]')].map((el) => ({ testId: el.getAttribute('data-testid'), text: (el.innerText || el.textContent || '').trim().slice(0, 240) })), mapOverlayPane: document.querySelector('.leaflet-overlay-pane')?.outerHTML ?? 'map overlay pane missing' };
      }).catch((diagnosticError) => ({ diagnosticError: String(diagnosticError) }));
      await fs.mkdir(path.resolve('shots'), { recursive: true });
      await page.screenshot({ path: path.resolve('shots/debug-qa-s03.png'), fullPage: true }).catch(() => {});
    }
    results.push({ name: 'runtime check failed', pass: false, error: `${error.message}\nDiagnostics: ${JSON.stringify({ ...detail, lastConsoleMessages: consoleErrors.slice(-20), screenshot: 'shots/debug-qa-s03.png' }, null, 2)}` });
  } finally {
    if (browser) await browser.close();
    await preview.stop();
  }

  for (const result of results) {
    console.log(`${result.pass ? 'PASS' : 'FAIL'} â€” ${result.name}${result.error ? `: ${result.error}` : ''}`);
  }
  if (consoleErrors.length > 0) {
    console.log('Console errors:');
    for (const error of consoleErrors) console.log(`  ${error}`);
  }
  if (results.some((result) => !result.pass)) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});



