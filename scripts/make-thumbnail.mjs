import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';

const repo = path.resolve(import.meta.dirname, '..');
const source = path.join(repo, 'docs/screenshots/01-home-2d.png');
const out = path.join(repo, 'submission/thumbnail.png');
const image = (await fs.readFile(source)).toString('base64');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; width: 1200px; height: 800px; overflow: hidden; }
  body {
    font-family: Inter, 'Segoe UI', system-ui, sans-serif;
    background:
      radial-gradient(circle at 86% 18%, rgba(56, 189, 154, 0.30), transparent 42%),
      radial-gradient(circle at 12% 88%, rgba(251, 191, 36, 0.16), transparent 38%),
      linear-gradient(135deg, #071d1b 0%, #0c332f 52%, #061715 100%);
    color: #eafaf4;
    position: relative;
  }
  .grid {
    position: absolute; inset: 0;
    background-image:
      linear-gradient(rgba(110, 231, 183, 0.07) 1px, transparent 1px),
      linear-gradient(90deg, rgba(110, 231, 183, 0.07) 1px, transparent 1px);
    background-size: 48px 48px;
    mask-image: linear-gradient(to bottom, black, transparent 90%);
  }
  .traces { position: absolute; inset: 0; opacity: 0.5; }
  .content { position: relative; z-index: 2; height: 100%; padding: 64px 56px; display: flex; }
  .left { width: 520px; display: flex; flex-direction: column; justify-content: center; }
  .eyebrow {
    display: inline-flex; align-items: center; gap: 10px;
    font-size: 20px; font-weight: 700; letter-spacing: 0.18em;
    color: #6ee7b7; text-transform: uppercase; margin-bottom: 24px;
  }
  .eyebrow::before { content: ''; width: 34px; height: 3px; background: #6ee7b7; border-radius: 3px; }
  h1 {
    margin: 0; font-size: 116px; line-height: 0.94; font-weight: 800; letter-spacing: -0.055em;
    background: linear-gradient(180deg, #ffffff 10%, #a7f3d0 100%);
    -webkit-background-clip: text; color: transparent;
    text-shadow: 0 12px 50px rgba(16, 185, 129, 0.18);
  }
  .tagline { margin: 26px 0 0; font-size: 31px; font-weight: 600; color: #d9f7ec; letter-spacing: -0.01em; }
  .desc { margin: 14px 0 0; font-size: 21px; line-height: 1.5; color: #9fd8c6; max-width: 460px; }
  .chips { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 34px; }
  .chip {
    border: 1px solid rgba(110, 231, 183, 0.35); background: rgba(6, 78, 59, 0.55);
    color: #c6f6e3; padding: 9px 15px; border-radius: 999px; font-size: 17px; font-weight: 600;
  }
  .chip.amber { border-color: rgba(251, 191, 36, 0.45); background: rgba(120, 53, 15, 0.42); color: #fde68a; }
  .right { flex: 1; display: flex; align-items: center; justify-content: flex-end; }
  .window {
    width: 590px; height: 420px; border-radius: 20px; overflow: hidden;
    background: #ffffff; border: 1px solid rgba(167, 243, 208, 0.35);
    box-shadow: 0 40px 90px rgba(0, 0, 0, 0.55), 0 0 0 10px rgba(255, 255, 255, 0.04);
    transform: rotate(3deg);
  }
  .bar { height: 34px; background: #12312d; display: flex; align-items: center; gap: 7px; padding: 0 14px; }
  .dot { width: 10px; height: 10px; border-radius: 50%; background: #fb7185; }
  .dot:nth-child(2) { background: #fbbf24; }
  .dot:nth-child(3) { background: #34d399; }
  .url { margin-left: 14px; font-size: 13px; color: #94c5b6; }
  .screen { width: 100%; height: calc(100% - 34px); object-fit: cover; object-position: top center; display: block; }
  .badge {
    position: absolute; right: 56px; bottom: 52px; z-index: 3;
    font-size: 16px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase;
    color: #fde68a; border: 1px solid rgba(251, 191, 36, 0.4);
    background: rgba(15, 23, 42, 0.6); padding: 10px 16px; border-radius: 10px;
  }
</style>
</head>
<body>
  <div class="grid"></div>
  <svg class="traces" viewBox="0 0 1200 800" xmlns="http://www.w3.org/2000/svg">
    <g fill="none" stroke="#34d399" stroke-width="2">
      <path d="M0 690 H150 L190 650 H300 L330 620 H430" opacity="0.5" />
      <path d="M1200 120 H1060 L1030 150 H920 L890 120 H780" opacity="0.4" />
      <path d="M760 760 H820 L860 720 H1010 L1040 690 H1200" opacity="0.35" />
    </g>
    <g fill="#fbbf24">
      <circle cx="430" cy="620" r="5" opacity="0.7" /><circle cx="780" cy="120" r="5" opacity="0.6" />
    </g>
  </svg>
  <div class="content">
    <div class="left">
      <div class="eyebrow">Circuit fault finding lab</div>
      <h1>FaultLab</h1>
      <p class="tagline">Probe. Narrow. Diagnose.</p>
      <p class="desc">Hidden faults, real simulations, and an AI partner that never sees the answer.</p>
      <div class="chips">
        <span class="chip">Digital + analog</span>
        <span class="chip">Offline-first</span>
        <span class="chip">Teacher dashboard</span>
        <span class="chip amber">3D bench</span>
      </div>
    </div>
    <div class="right">
      <div class="window">
        <div class="bar"><span class="dot"></span><span class="dot"></span><span class="dot"></span><span class="url">faultlab.app/lab</span></div>
        <img class="screen" src="data:image/png;base64,${image}" alt="FaultLab lab screen" />
      </div>
    </div>
  </div>
  <div class="badge">Ryze Hacks 2026</div>
</body>
</html>`;

const candidates = await fs.readdir('/home/kali/.cache/ms-playwright').catch(() => []);
const chromiumDir = candidates.find((name) => name.startsWith('chromium-'));
const executablePath = chromiumDir
  ? `/home/kali/.cache/ms-playwright/${chromiumDir}/chrome-linux/chrome`
  : undefined;
const browser = await chromium.launch({
  headless: true,
  executablePath,
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 });
await page.setContent(html, { waitUntil: 'load' });
await page.screenshot({ path: out });
await browser.close();
console.log('created', out);
