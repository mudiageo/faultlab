# FaultLab

FaultLab is a digital/analog fault-finding lab for Ryze Hacks 2026. Students probe a secretly broken circuit, narrow the suspects, and diagnose the hidden fault. The simulator decides correctness; AI only coaches.

## Shipped features

- **Digital circuits (C1/C2/C3):** AND/OR/NOT/NAND/NOR/XOR/XNOR, presets (half/full/ripple adder, muxes, decoder), sequential SR latch, D/JK flip-flops, 2-bit counter.
- **Analog circuits (C4):** inverting/non-inverting/follower op-amp stages, RC low-pass, divider with load (custom pure-TypeScript MNA solver).
- **Faults (F1–F6):** stuck-at-0/1, open/floating input, wrong gate, delay/race fault, floating ground, loading/impedance mismatch. A level is valid only when some input makes the faulty output differ from healthy.
- **Diagnosis & scoring (S1–S5):** location + fault-type diagnosis, suspect counting after probes, score out of 100 (50 diagnosis + 30 information gained + 20 probe efficiency, -10 per wrong guess). Practice mode shows suspects live; test mode reveals after completion. Prediction mode is tracked but not penalised.
- **Instruments:** logic probe (0/1/X logged), logic analyzer (multi-channel, zoom, cursor, time-stamped probes), oscilloscope (2 channels, volts/div, time/div, Vpp/frequency).
- **Views:** 2D schematic and lazy-loaded 3D bench (Threlte/Three.js) with orbit/zoom/reset; falls back to 2D when WebGL is unavailable or 3D fails to load. View switch keeps the same attempt state.
- **Learning (L1–L3):** 17 graded levels (digital + analog) + short tutorial, on-device progress/attempt history (Dexie), skill map by fault/circuit type, custom digital circuit builder (validate/wire/delete/undo/save/load; rejects two outputs on one net), shareable challenge links that encode circuit+seed only (no hidden fault).
- **AI lab partner (A1–A4):** 18+ confirmation gate, allowlisted context only (circuit/observations/suspect counts — never the hidden fault/answer). Optional Gemini API via server-side env (`AI_API_KEY`); offline/error/rate-limit falls back to rule-based hints. The app never blocks on AI.
- **Teacher mode (T1–T7):** Better Auth teacher sign-in gated by `TEACHER_EMAILS` allowlist, class creation + join code, nickname-only student join (no names/emails/birthdays), assignment builder, student assignment start/submit flow (server-side score recomputation from event log), dashboard (scores/common wrong diagnoses/students needing attention), step-by-step attempt replay, anonymised live projector view (polling, updates within 3s), AI/local feedback draft that the teacher must edit and explicitly mark as sent, CSV export and printable report.
- **Offline/privacy:** solo progress stored on device; service worker/offline support. Assignment submissions that fail while offline are queued locally (Dexie, unsynced) and retried when back online. Student identity is nickname + opaque token hash only. No secrets in repo.

## Run locally

```bash
pnpm install
cp .env.example .env
pnpm dev
```

Useful commands:

```bash
pnpm check      # type/svelte check
pnpm test:unit  # Vitest
pnpm build      # production build
pnpm test:e2e   # Playwright (requires browser install)
```

## Environment

See `.env.example`. Key notes:

- `DATABASE_URL` is required for Drizzle/DB-backed teacher features.
- `TEACHER_EMAILS` controls who can use teacher mode.
- `AI_API_KEY` is optional; leave empty for offline rule-based AI hints/drafts.
- Never commit `.env` or secrets.

## Docs

- `docs/SPEC.md` — product spec
- `docs/ARCHITECTURE.md` — architecture
- `docs/TEST-PLAN.md` — test plan and T18 run status
- `TASKS.md` — task log
- `submission/DISCLOSURE.md` — AI/tool disclosure
- `submission/CHECKLIST.md` — submission checklist

## Screenshots

Screenshot capture was not automated in this environment (Playwright browser install skipped). Capture the images listed in `docs/screenshots/README.md` before submission and place them in `docs/screenshots/`.

## Notes / known limits

- Playwright e2e and manual device/browser/keyboard/WebGL/usability checks were not run locally; automated unit/integration-style Vitest coverage passes (138 tests).
- Production hosting target is not configured in-repo (`@sveltejs/adapter-auto` warns locally).
- The analog oscilloscope is a C4 preset demo panel (not level-wired).
- No real student PII is collected; users confirm 18+ for AI provider terms.

## Credits

Built by the FaultLab team for Ryze Hacks 2026. See `submission/DISCLOSURE.md` for AI/tools/libraries.
