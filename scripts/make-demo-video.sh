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

# Keep the real recorded timing, scale/pad to 1280x720, add subtle fades.
DUR=$(ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "$IN" | python3 -c 'import sys; print(max(20, float(sys.stdin.read().strip() or 180)))')
FADE_OUT=$(python3 -c "print(max(0, float('$DUR') - 1.2))")
VF="scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,format=yuv420p,fade=t=in:st=0:d=0.6,fade=t=out:st=${FADE_OUT}:d=1.2"

if [ -f "$NARR" ]; then
  ffmpeg -y -i "$IN" -i "$NARR" \
    -filter_complex "[0:v]${VF}[v];[1:a]apad,volume=1.0[a]" \
    -map "[v]" -map "[a]" -c:v libx264 -preset medium -crf 23 -c:a aac -b:a 128k -t "$DUR" -movflags +faststart "$OUT"
else
  ffmpeg -y -i "$IN" \
    -filter_complex "[0:v]${VF}[v];anullsrc=r=44100:cl=stereo[a]" \
    -map "[v]" -map "[a]" -c:v libx264 -preset medium -crf 23 -c:a aac -b:a 128k -t "$DUR" -movflags +faststart "$OUT"
fi

echo "created $OUT (${DUR}s)"
