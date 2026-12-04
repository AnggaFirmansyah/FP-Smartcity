import fs from 'node:fs/promises';
import path from 'node:path';
import { startPreview } from './lib/preview.mjs';
import { chromium } from 'playwright';

const SCENE_IDS = ['s01', 's02', 's03', 's04', 's05', 's06', 's07', 's08', 's09', 's10', 's11'];
const results = [];
const consoleMessages = [];
let page;

async function diagnostics(name) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const debug = await page.evaluate(() => {
    const state = window.__sim?.getState?.();
    const point = state?.points?.find((item) => item.name === 'TPS3R 1');
    return {
      store: state ? {
        point,
        tasks: state.tasks,
        reports: state.reports,
        clock: { running: state.clock.running, speed: state.clock.speed },
        lastEvent: state.lastEvent,
      } : 'window.__sim unavailable',
      testIds: [...document.querySelectorAll('[data-testid]')].map((el) => ({
        testId: el.getAttribute('data-testid'), text: (el.innerText || el.textContent || '').trim().slice(0, 240),
      })),
      mapOverlayPane: document.querySelector('.leaflet-overlay-pane')?.outerHTML ?? 'map overlay pane missing',
    };
  }).catch((error) => ({ evaluateError: String(error) }));
  await fs.mkdir(path.resolve('shots'), { recursive: true });
  const screenshot = path.resolve('shots', `debug-${slug}.png`);
  await page.screenshot({ path: screenshot, fullPage: true }).catch(() => {});
  return `\nDiagnostics: ${JSON.stringify({ ...debug, lastConsoleMessages: consoleMessages.slice(-20), screenshot }, null, 2)}`;
}

async function check(name, action) {
  try {
    await action();
    results.push({ name, pass: true });
  } catch (error) {
    results.push({ name, pass: false, error: `${error.message}${await diagnostics(name)}` });
  }
}

async function main() {
  const preview = await startPreview();
  const baseUrl = preview.url;
  let browser;
  try {
    browser = await chromium.launch();
    page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    page.on('console', (message) => { consoleMessages.push(`console.${message.type()}: ${message.text()}`); });
    page.on('pageerror', (error) => { consoleMessages.push(`pageerror: ${error.message}`); });

    await check('Console all 11 scenes', async () => {
      for (const scene of SCENE_IDS) {
        await page.goto(`${baseUrl}/?qa=1&scene=${scene}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(180);
      }
      if (consoleMessages.some((message) => message.startsWith('console.error') || message.startsWith('pageerror'))) {
        throw new Error(consoleMessages.join(' | '));
      }
    });

    await page.goto(`${baseUrl}/?qa=1&scene=s04`, { waitUntil: 'networkidle' });
    await page.keyboard.press('r');
    await page.getByTestId('sim-set-90').click();
    await check('S04 alert and notification sync', async () => {
      await page.getByTestId('dashboard-alert-banner').waitFor({ state: 'visible' });
      await page.getByTestId('activity-card').getByText(/Peringatan dini/).waitFor({ state: 'visible' });
      await page.getByTestId('officer-notification').waitFor({ state: 'visible' });
      await page.getByTestId('officer-task-card').getByText('Angkut TPS3R 1').waitFor({ state: 'visible' });
    });

    await page.goto(`${baseUrl}/?qa=1&scene=s05`, { waitUntil: 'networkidle' });
    await page.keyboard.press('r');
    await check('S05 check-in lowers fill and preserves activity history', async () => {
      const pointId = await page.evaluate(() => window.__sim.getState().points.find((item) => item.name === 'TPS3R 1')?.id);
      if (!pointId) throw new Error('TPS3R 1 id was not found in the simulation store');
      await page.getByTestId('accept-task').click();
      await page.getByTestId('checkin-button').click();
      const value = page.getByTestId(`gauge-value-${pointId}`);
      await page.waitForFunction((id) => {
        const state = window.__sim?.getState?.();
        const fill = state?.points.find((item) => item.id === id)?.fillPct;
        const gauge = Number(document.querySelector(`[data-testid="gauge-value-${id}"]`)?.textContent?.replace('%', ''));
        return typeof fill === 'number' && fill <= 20 && Number.isFinite(gauge) && gauge <= 20;
      }, pointId, { timeout: 5000 });
      const storePoint = await page.evaluate((id) => window.__sim.getState().points.find((item) => item.id === id), pointId);
      const gaugeFill = Number((await value.textContent()).replace('%', ''));
      if (storePoint.fillPct > 20 || gaugeFill > 20) throw new Error(`fill mismatch: store ${storePoint.fillPct}%, gauge ${gaugeFill}%`);
      const gaugeText = await page.getByTestId(`gauge-${pointId}`).innerText();
      if (!/Normal/.test(gaugeText)) throw new Error(`status badge did not return to Normal: ${gaugeText}`);
      if (await page.getByTestId('dashboard-alert-banner').count()) throw new Error('dashboard alert banner remains visible');
      const feed = await page.getByTestId('activity-card').innerText();
      for (const [label, pattern] of [['peringatan', /peringatan/i], ['tugas diterima', /tugas.*diterima|diterima.*tugas/i], ['check-in/selesai', /check-in|selesai/i]]) {
        if (!pattern.test(feed)) throw new Error(`activity feed missing ${label}: ${feed}`);
      }
    });

    await page.goto(`${baseUrl}/?qa=1&scene=s06`, { waitUntil: 'networkidle' });
    await page.keyboard.press('r');
    await check('S06 anonymous report round-trip and advance', async () => {
      const anon = page.getByTestId('anonymous-toggle');
      if ((await anon.getAttribute('aria-checked')) !== 'true') await anon.click();
      await page.getByTestId('submit-report').click();
      await page.getByTestId('report-success').waitFor({ state: 'visible' });
      const success = await page.getByTestId('report-success').innerText();
      const report = await page.evaluate(() => window.__sim.getState().reports[0]);
      if (!report?.id || !success.includes(report.id)) throw new Error(`success state does not show newest store report id: ${success}`);
      const reportId = report.id;
      const pin = page.locator(`path.report-pin[data-report-id="${reportId}"]`);
      await pin.waitFor({ state: 'attached' });
      const pinBox = await pin.boundingBox();
      if (!pinBox || pinBox.width <= 0 || pinBox.height <= 0) throw new Error(`report pin ${reportId} has no non-zero bounding box`);
      if (await pin.getAttribute('data-report-id') !== reportId) throw new Error('map pin report id does not match newest report');
      await page.getByTestId('tab-status').click();
      const row = page.locator(`[data-testid="report-row"][data-report-id="${reportId}"]`);
      await row.waitFor({ state: 'visible' });
      if (!(await row.getByText('Anonim').count())) throw new Error('anonymous badge missing');
      if (!(await row.getByLabel('Status laporan: Diterima').count())) throw new Error('stepper is not at Diterima');
      const feed = await page.getByTestId('activity-card').innerText();
      if (!/report\.submit|laporan/i.test(feed)) throw new Error(`activity feed has no report entry: ${feed}`);
      await page.getByTestId(`advance-report-${reportId}`).click();
      if (!(await row.getByLabel('Status laporan: Ditugaskan ke petugas').count())) throw new Error('stepper did not advance to Ditugaskan');
    });

    await page.goto(`${baseUrl}/?qa=1&scene=s06`, { waitUntil: 'networkidle' });
    await page.keyboard.press('r');
    await check('Theme keyboard toggle keeps phone palette light', async () => {
      const phone = page.locator('.phone-screen');
      const before = await phone.evaluate((el) => getComputedStyle(el).backgroundColor);
      const themeBefore = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
      await page.keyboard.press('t');
      await page.waitForFunction((previous) => document.documentElement.getAttribute('data-theme') !== previous, themeBefore);
      const themeAfter = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
      const after = await phone.evaluate((el) => getComputedStyle(el).backgroundColor);
      if (themeBefore === themeAfter || before !== after) throw new Error(`theme changed ${themeBefore}->${themeAfter}, phone ${before}->${after}`);
      if (await page.locator('[data-testid="split-view"]').getAttribute('data-dashboard-theme') !== themeAfter) throw new Error('dashboard did not reflect the new theme');
    });

    if (consoleMessages.some((message) => message.startsWith('console.error') || message.startsWith('pageerror'))) {
      await check('Console/page errors during interactions', async () => { throw new Error(consoleMessages.filter((message) => message.startsWith('console.error') || message.startsWith('pageerror')).join(' | ')); });
    } else results.push({ name: 'Console/page errors during interactions', pass: true });
  } finally {
    if (browser) await browser.close();
    await preview.stop();
  }
  for (const result of results) console.log(`${result.pass ? 'PASS' : 'FAIL'} — ${result.name}${result.error ? `: ${result.error}` : ''}`);
  if (!results.length || results.some((result) => !result.pass)) process.exit(1);
}

main().catch((error) => { console.error(error); process.exit(1); });
