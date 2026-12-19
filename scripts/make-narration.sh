#!/usr/bin/env bash
set -euo pipefail
# Generates artifacts/narration.mp3 using ElevenLabs when ELEVENLABS_API_KEY is set.
# Usage: ELEVENLABS_API_KEY=... ELEVENLABS_VOICE_ID=... ./scripts/make-narration.sh
OUT_DIR="artifacts"
mkdir -p "$OUT_DIR"
TEXT_FILE="$OUT_DIR/narration.txt"
OUT_MP3="$OUT_DIR/narration.mp3"

cat > "$TEXT_FILE" <<'TXT'
Welcome to FaultLab, a browser based laboratory for finding hidden faults in digital and analog circuits. The idea is simple: a circuit is secretly broken, you probe it, narrow the suspects, and commit to a diagnosis. The simulator decides what is correct. The AI lab partner can help you think, but it never sees the hidden fault.

We begin on the main lab screen. The two dimensional schematic shows every component and pin. Inputs can be switched, nodes can be selected, and each probe is logged with its inputs and reading. Careful students probe only what they need, because efficient investigation is part of the score. Practice mode shows the suspect count; test mode hides it until the attempt is over.

Below the schematic is the logic analyzer. It samples digital signals over time, lets you zoom the waveforms, move a cursor, and probe the circuit at a chosen moment. This is especially useful for sequential circuits such as latches, flip flops and counters, where a fault may appear only after a clock edge or a delay.

For analog circuits, the oscilloscope shows two channels with volts per division, time per division, frequency and amplitude controls. Students can compare expected and measured waveforms, measure peak to peak voltage and frequency, and diagnose faults such as a floating ground or an unexpected load.

The three dimensional bench view gives the circuit a physical feel. You can orbit and zoom the workbench, and if WebGL is unavailable the app automatically falls back to the reliable two dimensional schematic. Both views share the same circuit store, so a probe or diagnosis is identical in either view.

Progress is stored on the device with Dexie, so solo practice works offline. Ten graded levels introduce gates, adders, sequential logic and analog skills. A short tutorial and a skill map show what has been covered and what comes next.

The custom builder turns the lab into a creation tool. Components are dragged from the palette onto a canvas, placed on a grid, and connected by clicking one pin and then another. The builder validates the circuit, prevents two outputs from sharing a net, and can save or load circuits locally. Challenge links encode only the circuit and a seed, never the hidden fault.

Students can join a teacher's class with a join code and a nickname. No real name, email address or birthday is collected, and users confirm they are eighteen or older. Assignments can restrict the fault family, set the mode, and limit the number of probes. When an assignment is loaded, the lab applies those settings and submits the result to the teacher with a server side score check. If the device is offline, the attempt is queued locally and retried later.

Teachers get a dashboard with class summaries, common wrong diagnoses, students who may need attention, attempt replay, printable reports and CSV export. Feedback drafts are generated only from visible attempt facts, and a teacher must review and explicitly mark them as sent. The projector view is anonymised: it shows aggregated progress without nicknames or hidden fault details.

A live challenge begins when a teacher starts a session and shares the code. Students enter the code on the student page, the lab loads the assignment in live mode, and the projector updates joined, submitted, correct and average score counts. The hidden fault remains hidden until an attempt ends.

FaultLab was built with SvelteKit and Svelte five runes, Vite Plus, Tailwind, Threlte and Three.js for the bench, Dexie for offline storage, Drizzle and PostgreSQL for teacher data, Better Auth for teacher access, Vitest and Playwright for testing, and GitHub Actions for the manual demo media workflow. Narration in this video was generated with ElevenLabs when an API key was available.

The result is a fast, keyboard accessible lab that makes diagnosis practice repeatable, fair and private. Probe, narrow, diagnose.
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
