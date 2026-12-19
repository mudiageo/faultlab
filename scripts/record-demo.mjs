import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';

const baseUrl = (process.env.DEMO_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');
const outDir = path.resolve('artifacts');
const shotsDir = path.resolve('docs/screenshots');
await fs.mkdir(outDir, { recursive: true });
await fs.mkdir(shotsDir, { recursive: true });

const videoDir = path.join(outDir, 'pw-video');
await fs.mkdir(videoDir, { recursive: true });

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: videoDir, size: { width: 1280, height: 720 } },
  colorScheme: 'light',
});
await context.addInitScript(() => {
  try { localStorage.setItem('faultlab-age-confirmed', '18+'); } catch {}
});
const page = await context.newPage();
page.setDefaultTimeout(15000);

async function dismissAgeGate() {
  const confirm = page.getByRole('button', { name: /I am 18\+|18 or older|confirm/i }).first();
  if (await confirm.isVisible().catch(() => false)) {
    await confirm.click().catch(() => {});
    await sleep(350);
  }
}

async function shot(name) {
  await dismissAgeGate();
  await page.screenshot({ path: path.join(shotsDir, name), fullPage: false }).catch(() => {});
  console.log('screenshot', name);
}

try {
  // Home / lab
  await page.goto(baseUrl + '/', { waitUntil: 'networkidle', timeout: 30000 });
  await sleep(1200);
  // Age gate
  const confirm = page.getByRole('button', { name: /I am 18\+|18 or older|confirm/i }).first();
  if (await confirm.isVisible().catch(() => false)) {
    await confirm.click().catch(() => {});
    await sleep(600);
  }
  await shot('01-home-2d.png');

  // Interact with lab: toggle an input and probe
  const switches = page.locator('button:has-text("IN"), button.input-toggle, button:has-text("Value:")');
  const count = await switches.count().catch(() => 0);
  if (count > 0) {
    await switches.nth(0).click().catch(() => {});
    await sleep(700);
  }
  // select a probe node
  const probeNode = page.locator('button:has-text(".y") , button:has-text(".out") , button.node-button').first();
  if (await probeNode.isVisible().catch(() => false)) {
    await probeNode.click().catch(() => {});
    await sleep(500);
  }
  const probeBtn = page.getByRole('button', { name: /Probe selected node/i }).first();
  if (await probeBtn.isVisible().catch(() => false)) {
    await probeBtn.click().catch(() => {});
    await sleep(900);
  }
  await shot('02-lab-probe.png');

  // Try 3D view if available
  const viewSelect = page.locator('#view-select');
  if (await viewSelect.isVisible().catch(() => false)) {
    await viewSelect.selectOption('3d').catch(() => {});
    await sleep(1500);
    await shot('03-lab-3d.png');
    await viewSelect.selectOption('2d').catch(() => {});
    await sleep(500);
  }

  // Builder
  await page.goto(baseUrl + '/builder', { waitUntil: 'networkidle', timeout: 30000 });
  await sleep(1200);
  await shot('04-builder.png');
  // drag a component on canvas if present
  const paletteItem = page.locator('[data-palette-type="and"]').first();
  const canvas = page.locator('[data-builder-canvas]').first();
  if (await paletteItem.isVisible().catch(() => false) && await canvas.isVisible().catch(() => false)) {
    const box = await canvas.boundingBox();
    if (box) {
      await paletteItem.dragTo(canvas, { targetPosition: { x: box.width * 0.55, y: box.height * 0.45 } }).catch(() => {});
      await sleep(800);
    }
  }
  await shot('05-builder-drag.png');

  // Student
  await page.goto(baseUrl + '/student', { waitUntil: 'networkidle', timeout: 30000 });
  await sleep(1000);
  await shot('06-student.png');

  // Teacher sign-in
  await page.goto(baseUrl + '/teacher/login', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await sleep(1000);
  await shot('07-teacher-signin.png');

  // Teacher dashboard (may redirect if not signed in, still capture)
  await page.goto(baseUrl + '/teacher', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await sleep(1000);
  await shot('08-teacher-dashboard.png');

  // Mobile viewport screenshots
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(baseUrl + '/', { waitUntil: 'networkidle', timeout: 30000 });
  await sleep(1000);
  await shot('09-home-mobile.png');
  await page.goto(baseUrl + '/builder', { waitUntil: 'networkidle', timeout: 30000 });
  await sleep(1000);
  await shot('10-builder-mobile.png');

  await sleep(800);
} finally {
  await context.close(); // saves video
  await browser.close();
}

// Find recorded video
const files = await fs.readdir(videoDir);
const webm = files.find(f => f.endsWith('.webm'));
if (!webm) {
  console.error('No Playwright video recorded');
  process.exit(1);
}
const src = path.join(videoDir, webm);
const dest = path.join(outDir, 'demo-recording.webm');
await fs.copyFile(src, dest);
console.log('recorded', dest);
