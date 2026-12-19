#!/usr/bin/env bash
set -euo pipefail
IN="artifacts/demo-recording.webm"
NARR="artifacts/narration.mp3"
OUT="artifacts/faultlab-demo.mp4"
mkdir -p artifacts

if [ ! -f "$IN" ]; then
  echo "Missing $IN" >&2
  exit 1
fi

# Base video: scale/pad to 1280x720, add subtle vignette and fade in/out, normalize timing.
VF="scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,format=yuv420p,fade=t=in:st=0:d=0.6,fade=t=out:st=28:d=1.2"

DUR=$(ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "$IN" | python3 -c 'import sys; print(max(20, min(60, float(sys.stdin.read().strip() or 30))))')
VF="scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,format=yuv420p,fade=t=in:st=0:d=0.6"

if [ -f "$NARR" ]; then
  ffmpeg -y -i "$IN" -i "$NARR" \
    -filter_complex "[0:v]${VF}[v];[1:a]apad,volume=1.0[a]" \
    -map "[v]" -map "[a]" -c:v libx264 -preset medium -crf 23 -c:a aac -b:a 128k -shortest -movflags +faststart "$OUT"
else
  ffmpeg -y -i "$IN" \
    -filter_complex "[0:v]${VF}[v];anullsrc=r=44100:cl=stereo[a]" \
    -map "[v]" -map "[a]" -c:v libx264 -preset medium -crf 23 -c:a aac -b:a 128k -shortest -movflags +faststart -t "$DUR" "$OUT"
fi

echo "created $OUT"
