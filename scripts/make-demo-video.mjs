import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const shotsDir = path.resolve('docs/screenshots');
const outDir = path.resolve('artifacts');
fs.mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, 'faultlab-demo.mp4');
const narration = path.join(outDir, 'narration.mp3');
const hasNarration = fs.existsSync(narration);

const images = fs.readdirSync(shotsDir)
  .filter((f) => /^\d+.*\.png$/i.test(f))
  .sort()
  .map((f) => path.join(shotsDir, f));

if (images.length === 0) {
  console.error('No screenshots found in docs/screenshots');
  process.exit(1);
}

const durationPer = 4;
const fade = 0.5;
const size = '1280x720';
const fps = 30;
const framesPer = durationPer * fps;

const inputs = [];
const filters = [];
images.forEach((img, i) => {
  inputs.push('-loop', '1', '-t', String(durationPer), '-i', img);
  const z = i % 2 === 0 ? "min(zoom+0.0008,1.08)" : "if(eq(on,1),1.08,max(zoom-0.0008,1.0))";
  filters.push(`[${i}:v]scale=${size}:force_original_aspect_ratio=decrease,pad=${size}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p,zoompan=z='${z}':d=${framesPer}:s=${size}:fps=${fps},trim=duration=${durationPer},setpts=PTS-STARTPTS[v${i}]`);
});

// title card
inputs.push('-f', 'lavfi', '-t', '3', '-i', `color=c=#0f2a2a:s=${size}:r=${fps}`);
const titleIdx = images.length;
filters.push(`[${titleIdx}:v]drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:text='FaultLab':fontcolor=white:fontsize=72:x=(w-text_w)/2:y=(h-text_h)/2-30,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf:text='Digital/Analog Fault-Finding Lab':fontcolor=#b7d7d0:fontsize=32:x=(w-text_w)/2:y=(h-text_h)/2+40,format=yuv420p[title]`);

// chain: title + v0..vn
let chain = [];
let prev = 'title';
let offset = 3 - fade;
for (let i = 0; i < images.length; i++) {
  const outLabel = i === images.length - 1 ? 'final' : `x${i}`;
  chain.push(`[${prev}][v${i}]xfade=transition=fade:duration=${fade}:offset=${offset.toFixed(2)}[${outLabel}]`);
  prev = outLabel;
  offset = offset + durationPer - fade;
}

const filterComplex = [...filters, ...chain].join(';');
const args = ['-y', ...inputs];
let fc = filterComplex;
if (hasNarration) {
  args.push('-i', narration);
  const narIdx = inputs.filter(x => x === '-i').length; // narration input index
  // actually narration is appended after all image/title inputs, so index = images.length + 1
  const nIdx = images.length + 1;
  fc = filterComplex + `;anullsrc=r=44100:cl=stereo[bed];[${nIdx}:a]apad,volume=1.0[nar];[bed][nar]amix=inputs=2:duration=first:dropout_transition=2[aout]`;
  args.push('-filter_complex', fc, '-map', '[final]', '-map', '[aout]', '-c:a', 'aac', '-shortest');
} else {
  args.push('-filter_complex', fc, '-map', '[final]');
}
args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-r', String(fps), '-movflags', '+faststart', out);
execFileSync('ffmpeg', args, { stdio: 'inherit' });
console.log(`created ${out}`);
