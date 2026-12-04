import fs from 'node:fs/promises';
import path from 'node:path';
import { startPreview } from './lib/preview.mjs';
import { chromium } from 'playwright';

const SHOTS_DIR = path.resolve('shots');
const SCENE_IDS = [
  's01',
  's02',
  's03',
  's04',
  's05',
  's06',
  's07',
  's08',
  's09',
  's10',
  's11',
];

async function main() {
  await fs.mkdir(SHOTS_DIR, { recursive: true });

  const preview = await startPreview();
  const BASE_URL = preview.url;

  try {
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    const errors = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

    for (const theme of ['dark', 'light']) {
      for (const sceneId of SCENE_IDS) {
        await page.addInitScript((t) => {
          localStorage.setItem('smartwaste-theme', t);
        }, theme);
        await page.goto(`${BASE_URL}/?qa=1&scene=${sceneId}`, { waitUntil: 'networkidle' });
        await page.evaluate((t) => {
          document.documentElement.setAttribute('data-theme', t);
        }, theme);
        await page.waitForTimeout(450);
        await page.screenshot({ path: path.join(SHOTS_DIR, `${sceneId}-${theme}.png`) });
      }
    }

    // Split-view scenes at both recording and laptop sizes.
    const splitScenes = ['s04', 's05', 's06'];
    const splitViewports = [
      { width: 1920, height: 1080, label: '1920x1080' },
      { width: 1366, height: 768, label: '1366x768' },
    ];

    for (const theme of ['dark', 'light']) {
      for (const viewport of splitViewports) {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        for (const sceneId of splitScenes) {
          await page.addInitScript((t) => {
            localStorage.setItem('smartwaste-theme', t);
          }, theme);
          await page.goto(`${BASE_URL}/?qa=1&scene=${sceneId}`, { waitUntil: 'networkidle' });
          await page.evaluate((t) => {
            document.documentElement.setAttribute('data-theme', t);
          }, theme);
          await page.waitForTimeout(550);
          await page.screenshot({
            path: path.join(SHOTS_DIR, `${sceneId}-${viewport.label}-${theme}.png`),
          });
        }
      }
    }

    // Extra S03 framing checks: 1920/1366 in both themes, basemap OFF.
    const s03Viewports = [
      { width: 1920, height: 1080, label: '1920x1080' },
      { width: 1366, height: 768, label: '1366x768' },
    ];

    for (const theme of ['dark', 'light']) {
      for (const viewport of s03Viewports) {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.addInitScript((t) => {
          localStorage.setItem('smartwaste-theme', t);
        }, theme);
        await page.goto(`${BASE_URL}/?qa=1&scene=s03`, { waitUntil: 'networkidle' });
        await page.evaluate((t) => {
          document.documentElement.setAttribute('data-theme', t);
        }, theme);
        await page.waitForTimeout(500);
        await page.screenshot({
          path: path.join(SHOTS_DIR, `s03-${viewport.label}-${theme}-off.png`),
        });
      }
    }

    // One shot with the optional OpenStreetMap base layer enabled (dark theme).
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.addInitScript(() => {
      localStorage.setItem('smartwaste-theme', 'dark');
    });
    await page.goto(`${BASE_URL}/?qa=1&scene=s03`, { waitUntil: 'networkidle' });
    await page.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'dark');
    });
    await page.getByTestId('layer-peta-dasar').click();
    await page.waitForTimeout(1500);
    await page.screenshot({
      path: path.join(SHOTS_DIR, 's03-1920x1080-dark-on.png'),
    });

    await browser.close();
    if (errors.length > 0) {
      throw new Error(`Console/page errors detected:\n${errors.join('\n')}`);
    }
    console.log(
      `Captured ${SCENE_IDS.length * 2} scene screenshots plus S03 viewport variants in ${SHOTS_DIR}`,
    );
  } finally {
    await preview.stop();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

