# FaultLab — Devpost submission copy

## Elevator pitch

**Probe. Narrow. Diagnose. FaultLab is an offline-first circuit fault-finding lab with digital and analog simulators, AI hints, and an anonymised teacher dashboard.**

## Project Story / About the project

```markdown
## Inspiration

Fault diagnosis is easy to demonstrate and hard to practise. In a real lab, faults are fixed by staff, hardware is limited, and students often hear the answer before they have built a reasoning process. We wanted a browser lab where a circuit can be secretly broken, the simulator decides the truth, and the learner has to probe, compare evidence, and commit to a diagnosis.

We also wanted the fun part of debugging: a visible bench, a logic analyzer, an oscilloscope, graded levels, and a teacher view that shows class progress without exposing the hidden fault or student identities.

## What it does

FaultLab gives students a circuit with a hidden fault. They toggle inputs, probe nodes, read waveforms, narrow the suspect list, and submit a diagnosis. The score rewards efficient probing and penalizes wrong guesses; the simulator, not the AI, decides whether the diagnosis is correct.

The lab includes:

- A pure-TypeScript digital simulator with gate delays, three-valued logic, sequential circuits, and replayable probe logs.
- An analog engine using modified nodal analysis, with op-amps, RC response, and analog fault types.
- Graded levels plus a short onboarding tutorial, with progress stored on-device through Dexie so solo practice works offline.
- 2D schematic and 3D bench views, a logic analyzer, an oscilloscope, and a custom circuit builder with shareable challenge links.
- An AI lab partner that receives only an allowlisted summary of observations and never receives the hidden fault.
- Teacher tools for classes, nickname-only student tokens, assignments, dashboards, replay, CSV export, feedback drafts, and an anonymised live projector.
- A drag-and-drop circuit builder, a live challenge code flow, and a manually triggered demo-media workflow that records the real app with Playwright and composes it with ffmpeg. Optional narration uses ElevenLabs when a key/secret is available.

Privacy and safety were part of the design: users confirm they are 18+, students provide only a nickname, no names/emails/birthdays are collected, and hidden fault details are never sent to the AI or shown before an attempt ends.

## How we built it

The simulation core lives in pure TypeScript with no Svelte, DOM, or rendering imports, so it can be tested exhaustively and shared by both views. SvelteKit and Svelte 5 runes power the UI; Tailwind and shadcn-style primitives keep the shell consistent on desktop and mobile. Dexie stores progress and offline attempts locally. Drizzle and PostgreSQL back teacher accounts, classes, assignments, attempts, feedback, and live challenge sessions. Better Auth handles the teacher allowlist, while students join with nickname-only tokens.

The teacher dashboard recomputes scores from validated attempt events on the server. The projector shows only anonymised aggregates. The AI partner is optional: it uses a server-side allowlist of observations and has a rule-based fallback, and the teacher feedback draft must be edited and explicitly marked as sent.

For the demo, a GitHub Actions workflow is triggered manually. It records a real browser walkthrough with Playwright, captures screenshots, optionally generates ElevenLabs narration, and composes the final video with ffmpeg.

## Challenges we ran into

The hardest part was keeping the simulator authoritative while making the UI feel immediate. Digital timing, sequential races, and analog solving each required careful tests so that probes, replay, and scoring all agreed.

We also had to design around privacy: the AI must never receive the hidden fault, and the teacher projector must not expose nicknames or hidden fault details. The offline queue for assignment submissions was another tricky piece because local attempts can be created without a connection and must later sync without changing the score.

For the demo media, the first ElevenLabs setup used a premium voice/model and returned HTTP 402, which produced an invalid MP3 file. We fixed the narration script to use a free-tier-compatible voice/model and to validate the HTTP response before handing audio to ffmpeg.

## What we learned

We learned that a good debugging tool is less about revealing answers and more about structuring evidence. Probe costs, suspect counts, replay, and scoped AI hints all push students toward a repeatable method instead of guessing.

Technically, we learned how much discipline pure simulation boundaries buy you: once the core was framework-free, both the 2D and 3D views could share one circuit store without duplicating logic. We also learned to treat media generation as a release step, not a feature, by keeping it manual and reproducible in CI.

## What is next

The submitted build is feature-frozen for the deadline. The final polish items are uploading the recorded demo video, completing a manual mobile/keyboard QA pass, and generating/applying the Drizzle migration for the live-session tables so the live challenge code flow can be exercised against the deployed database.
```

## Built with tags

Copy these up to 25 tags:

```text
TypeScript, SvelteKit, Svelte 5, Tailwind CSS, shadcn-svelte, bits-ui, Vite+, Vitest, Playwright, Dexie, Drizzle ORM, PostgreSQL, Better Auth, Threlte, Three.js, Gemini API, ElevenLabs, GitHub Actions, Vercel, ffmpeg, Web Audio, Service Workers
```

## Try it out links

```text
Demo site: https://faultlab-tau.vercel.app/
GitHub repo: https://github.com/mudiageo/faultlab
Demo video (placeholder until final recording is uploaded): https://www.youtube.com/watch?v=faultlab-demo-placeholder
```

## Video note for the form

If Devpost requires a YouTube/Vimeo URL before you have uploaded the final file, paste the placeholder above and replace it after uploading. The real recording is generated by the `Demo media` workflow; the older local file is `artifacts/faultlab-demo.mp4` and the newly recorded browser capture is produced as `artifacts/demo-recording.webm` in the workflow artifacts.
