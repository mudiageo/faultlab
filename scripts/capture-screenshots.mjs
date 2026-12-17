import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';

const baseUrl = (process.env.DEMO_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');
const outDir = path.resolve('docs/screenshots');
await fs.mkdir(outDir, { recursive: true });

const shots = [
  { name: '01-home-2d.png', url: `${baseUrl}/`, width: 1366, height: 900, wait: 1500 },
  { name: '02-home-mobile.png', url: `${baseUrl}/`, width: 390, height: 844, wait: 1500 },
  { name: '03-student.png', url: `${baseUrl}/student`, width: 1366, height: 900, wait: 1000 },
  { name: '04-teacher-signin.png', url: `${baseUrl}/teacher/sign-in`, width: 1366, height: 900, wait: 1000 },
  { name: '05-teacher-dashboard.png', url: `${baseUrl}/teacher`, width: 1366, height: 900, wait: 1000 },
];

const browser = await chromium.launch({ headless: true });
try {
  for (const shot of shots) {
    const context = await browser.newContext({ viewport: { width: shot.width, height: shot.height } });
    const page = await context.newPage();
    try {
      await page.goto(shot.url, { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(shot.wait);
      const confirm = page.getByRole('button', { name: /I am 18\+|confirm|continue/i }).first();
      if (await confirm.isVisible().catch(() => false)) {
        await confirm.click({ timeout: 1000 }).catch(() => {});
        await page.waitForTimeout(500);
      }
      await page.screenshot({ path: path.join(outDir, shot.name), fullPage: false });
      console.log(`captured ${shot.name}`);
    } catch (error) {
      console.error(`failed ${shot.name}:`, error?.message || error);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
