#!/usr/bin/env bash
set -euo pipefail
# Generates artifacts/narration.mp3 using ElevenLabs when ELEVENLABS_API_KEY is set.
# Usage: ELEVENLABS_API_KEY=... ELEVENLABS_VOICE_ID=... ./scripts/make-narration.sh
OUT_DIR="artifacts"
mkdir -p "$OUT_DIR"
TEXT_FILE="$OUT_DIR/narration.txt"
OUT_MP3="$OUT_DIR/narration.mp3"

cat > "$TEXT_FILE" <<'TXT'
FaultLab is a digital and analog fault-finding lab. Students probe a secretly broken circuit, narrow the suspects, and diagnose the hidden fault. The simulator decides correctness, while the AI coach gives hints without revealing the answer.
Students can practice on graded digital and analog levels, use a logic probe, logic analyzer, and oscilloscope, and switch between 2D and 3D views.
Teachers can create classes and assignments, watch anonymized live progress, review step-by-step replays, export reports, and send feedback drafts they approve.
FaultLab works offline for solo practice and keeps student data minimal.
TXT

if [ -z "${ELEVENLABS_API_KEY:-}" ]; then
  echo "ELEVENLABS_API_KEY not set; skipping narration."
  exit 0
fi

VOICE_ID="${ELEVENLABS_VOICE_ID:-pNInz6obpgDQGcFmaJgB}" # Adam; works on free tier with turbo model
MODEL_ID="${ELEVENLABS_MODEL_ID:-eleven_turbo_v2_5}"

STATUS=$(curl -sS -w "%{http_code}" -o "$OUT_MP3" -X POST "https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}" \
  -H "xi-api-key: ${ELEVENLABS_API_KEY}" \
  -H "Content-Type: application/json" \
  -H "Accept: audio/mpeg" \
  --data @- <<JSON
{
  "text": $(python3 -c 'import json,sys; print(json.dumps(open("artifacts/narration.txt").read()))'),
  "model_id": "${MODEL_ID}",
  "voice_settings": { "stability": 0.45, "similarity_boost": 0.8 }
}
JSON
)

if [ "$STATUS" != "200" ]; then
  echo "ElevenLabs narration failed (HTTP $STATUS); continuing without narration." >&2
  head -c 300 "$OUT_MP3" >&2 || true
  rm -f "$OUT_MP3"
  exit 0
fi

echo "created $OUT_MP3"
