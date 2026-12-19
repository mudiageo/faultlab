import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';

const baseUrl = (process.env.DEMO_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');
const outDir = path.resolve('artifacts');
const shotsDir = path.resolve('docs/screenshots');
const TARGET_MS = 180_000;
const started = Date.now();

await fs.mkdir(outDir, { recursive: true });
await fs.mkdir(shotsDir, { recursive: true });

const videoDir = path.join(outDir, 'pw-video');
await fs.mkdir(videoDir, { recursive: true });

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: videoDir, size: { width: 1280, height: 720 } },
  colorScheme: 'light',
});

// Age confirmation is stored on-device; pre-confirm so no modal blocks the demo.
await context.addInitScript(() => {
  try {
    localStorage.setItem('faultlab-age-confirmed', '18+');
  } catch {
    // Storage can be unavailable in private contexts; the dismiss helper still runs.
  }
});

const page = await context.newPage();
page.setDefaultTimeout(15000);

async function dismissAgeGate() {
  const confirm = page.getByRole('button', { name: /I am 18\+|18 or older|confirm/i }).first();
  if (await confirm.isVisible().catch(() => false)) {
    await confirm.click().catch(() => {});
    await sleep(400);
  }
}

async function shot(...names) {
  await dismissAgeGate();
  for (const name of names) {
    await page.screenshot({ path: path.join(shotsDir, name), fullPage: false }).catch(() => {});
  }
  console.log('screenshot', names.join(', '));
}

async function scene(label, seconds) {
  await dismissAgeGate();
  console.log('scene', label, seconds);
  await sleep(seconds * 1000);
}

async function open(url) {
  await page.goto(baseUrl + url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await dismissAgeGate();
  await sleep(900);
}

async function clickFirst(selector, pauseSeconds = 1) {
  const locator = page.locator(selector).first();
  if (await locator.isVisible().catch(() => false)) {
    await locator.click().catch(() => {});
    await sleep(pauseSeconds * 1000);
  }
}

async function scrollTo(selector) {
  const locator = page.locator(selector).first();
  if (await locator.count().catch(() => 0)) {
    await locator.scrollIntoViewIfNeeded().catch(() => {});
    await sleep(700);
  }
}

try {
  // 1. Landing / main lab.
  await open('/');
  await scene('home intro', 6);
  await shot('01-home-2d.png');

  // 2. Tutorial and skill map.
  await scrollTo('#tutorial-heading');
  await clickFirst('button:has-text("Next step")', 2);
  await clickFirst('button:has-text("Next step")', 2);
  await scrollTo('#skill-map-heading');
  await scene('tutorial and skill map', 5);

  // 3. Inputs and probing.
  await scrollTo('#schematic-heading');
  const toggles = page.locator('button.input-toggle');
  const toggleCount = Math.min(4, await toggles.count().catch(() => 0));
  for (let i = 0; i < toggleCount; i += 1) {
    await toggles.nth(i).click().catch(() => {});
    await sleep(1200);
  }
  const nodes = page.locator('button.node-button:not(.input-toggle)');
  const nodeCount = Math.min(4, await nodes.count().catch(() => 0));
  for (let i = 0; i < nodeCount; i += 1) {
    await nodes.nth(i).click().catch(() => {});
    await clickFirst('button:has-text("Probe selected node")', 1);
  }
  await shot('02-lab-probe.png');
  await scene('probe log', 4);

  // 4. Logic analyzer.
  await scrollTo('#analyzer-heading');
  await clickFirst('button[aria-label="Next sample"]', 1);
  await clickFirst('button[aria-label="Next sample"]', 1);
  await clickFirst('select[aria-label="Waveform zoom"]', 1);
  await scene('logic analyzer', 7);

  // 5. Oscilloscope.
  await scrollTo('#scope-heading');
  const scopeInputs = page.locator('input[aria-label="Source frequency in hertz"], input[aria-label="Source amplitude in volts"]');
  const scopeInputCount = Math.min(2, await scopeInputs.count().catch(() => 0));
  for (let i = 0; i < scopeInputCount; i += 1) {
    await scopeInputs.nth(i).fill('1200').catch(() => {});
    await scopeInputs.nth(i).dispatchEvent('input').catch(() => {});
    await sleep(1000);
  }
  await scene('oscilloscope', 7);

  // 6. 3D bench, then back to 2D.
  await scrollTo('#level-select');
  const viewSelect = page.locator('#view-select');
  if (await viewSelect.isVisible().catch(() => false)) {
    await viewSelect.selectOption('3d').catch(() => {});
    await scene('3D bench', 9);
    await shot('03-lab-3d.png');
    await viewSelect.selectOption('2d').catch(() => {});
    await sleep(800);
  }

  // 7. Builder: palette, drag/drop, wiring.
  await open('/builder');
  await scene('builder overview', 5);
  await shot('04-builder.png');

  const canvas = page.locator('[data-builder-canvas]').first();
  const palette = ['switch', 'lamp', 'and'];
  const box = await canvas.boundingBox().catch(() => null);
  for (let i = 0; i < palette.length; i += 1) {
    const item = page.locator(`[data-palette-type="${palette[i]}"]`).first();
    if (await item.isVisible().catch(() => false) && box) {
      await item.dragTo(canvas, {
        targetPosition: { x: box.width * (0.25 + i * 0.22), y: box.height * (0.25 + (i % 2) * 0.28) },
      }).catch(() => {});
      await sleep(1400);
    }
  }
  await shot('05-builder-drag.png');

  for (const ref of ['switch1.out', 'lamp1.in']) {
    const pin = page.locator(`[title="${ref}"]`).first();
    if (await pin.isVisible().catch(() => false)) {
      await pin.click().catch(() => {});
      await sleep(1200);
    }
  }
  await scene('builder wiring', 5);

  // 8. Student assignments and live join panel.
  await open('/student');
  await scene('student assignments', 7);
  await shot('06-student.png', '03-student.png');

  // 9. Teacher sign-in and dashboard.
  await open('/teacher/login');
  await scene('teacher sign in', 6);
  await shot('07-teacher-signin.png', '04-teacher-signin.png');
  await open('/teacher');
  await scene('teacher dashboard', 7);
  await shot('08-teacher-dashboard.png', '05-teacher-dashboard.png');

  // 10. Mobile views.
  await page.setViewportSize({ width: 390, height: 844 });
  await open('/');
  await scene('mobile lab', 7);
  await shot('09-home-mobile.png', '02-home-mobile.png');
  await open('/builder');
  await scene('mobile builder', 7);
  await shot('10-builder-mobile.png');

  // 11. Close on the desktop lab.
  await page.setViewportSize({ width: 1280, height: 720 });
  await open('/');
  await scrollTo('#schematic-heading');
  const remaining = TARGET_MS - (Date.now() - started);
  if (remaining > 0) await sleep(remaining);
  await scene('closing', 2);
} finally {
  await context.close(); // saves the recording
  await browser.close();
}

const files = await fs.readdir(videoDir);
const webm = files.find((file) => file.endsWith('.webm'));
if (!webm) {
  console.error('No Playwright video recorded');
  process.exit(1);
}
const src = path.join(videoDir, webm);
const dest = path.join(outDir, 'demo-recording.webm');
await fs.copyFile(src, dest);
console.log('recorded', dest);
