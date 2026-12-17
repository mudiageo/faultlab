# Tasks (hard deadline Fri 18 Dec 8:45 AM WAT)

| Done | ID  | Task                                                       | Needs | Target    |
| ---- | --- | ---------------------------------------------------------- | ----- | --------- |
| [x]  | T01 | Repo, scripts, CI, flags, `.env.example`, deploy empty app | -     | 10 Dec    |
| [x]  | T02 | Circuit types and presets C1-C2                            | T01   | 10 Dec    |
| [x]  | T03 | Digital simulator with delays and tests                    | T02   | 11 Dec    |
| [x]  | T04 | Faults F1-F3, validity check                               | T03   | 11 Dec    |
| [x]  | T05 | Suspect counting and score                                 | T04   | 11 Dec    |
| [x]  | T06 | 2D view, probe, diagnosis                                  | T05   | 12 Dec    |
| [x]  | T07 | Levels, tutorial, Dexie, offline                           | T06   | 12 Dec    |
| [x]  | T08 | AI lab partner and fallback, 18+ gate                      | T06   | 12 Dec    |
| [x]  | T09 | 3D bench, view switch, 2D fallback                         | T06   | 13 Dec    |
| [x]  | T10 | Sequential circuits, race faults                           | T05   | 13 Dec    |
| [x]  | T11 | Logic analyzer                                             | T10   | 13 Dec    |
| [x]  | T12 | Analog engine, presets, F5-F6                              | T05   | 14 Dec    |
| [x]  | T13 | Oscilloscope                                               | T12   | 14 Dec    |
| [x]  | T14 | Server data, teacher sign-in, classes, assignments         | T07   | 14 Dec    |
| [x]  | T15 | Dashboard, replay, export                                  | T14   | 15 Dec    |
| [x]  | T16 | Custom builder, challenge links, skill map                 | T09   | 15 Dec    |
| [x]  | T17 | Live challenge, feedback drafts                            | T15   | 15 Dec    |
| [x]  | T18 | Freeze: hide unfinished, fix bugs, run TEST-PLAN           | all   | 15-16 Dec |
| [ ]  | T19 | README, screenshots, disclosure                            | T18   | 16 Dec    |
| [ ]  | T20 | HUMAN: record video, submit                                | T19   | 17 Dec    |

## Log

- 2026-12-10: Plan created. Next: T01.
- 2026-12-14: T01 scaffolded (SvelteKit+Vite+ scripts, flags, SvelteKit env declarations/direct `$app/env/private` imports, CI via setup-vp, app shell). Checks/tests/build pass. Next: T02 circuit types + presets C1-C2. Known: adapter-auto warns on local build (deploy target handled by platform); `#lib` alias kept via Vite config.
- 2026-12-16: T02 complete: circuit model types plus C1 gate and C2 adder/mux/decoder presets with structural tests and registry. Next: T03 digital simulator (delays, truth tables). Known: SvelteKit warns about deprecated `config.alias`; adapter-auto warns on local build; drizzle.config/auth.schema have unrelated uncommitted local changes.
- 2026-12-16: T03 complete: pure-TS event-driven 3-valued digital simulator with per-gate delays, forcing, timed sampling and exhaustive C1/C2 truth-table tests. Next: T04 faults F1-F3 and validity check. Known: same alias/adapter warnings; local drizzle/auth changes still uncommitted.
- 2026-12-16: T04 complete: F1-F3 faults on circuit copies, observable-fault filtering, output signatures and validity witnesses. Next: T05 suspect counting and score. Known: same alias/adapter warnings; local drizzle/auth changes still uncommitted.
- 2026-12-16: T05 complete: suspect grouping, observation filtering, greedy best-strategy benchmark and 50/30/20 scoring with wrong-guess penalty. Next: T06 2D view, probe and diagnosis. Known: same alias/adapter warnings; local drizzle/auth changes still uncommitted.
- 2026-12-16: Committed generated Better Auth Drizzle schema and required `DATABASE_URL` for Drizzle commands. Idea logged: local SQLite dev schema is not in SPEC.md; awaiting approval before changing the data model. Next: T06.
- 2026-12-16: T06 complete: accessible 2D schematic, reactive lab store, probe log, prediction tracking, diagnosis form, hidden-fault reveal after completion and 50/30/20 result display. Next: T07 levels, tutorial, Dexie and offline. Known: Playwright browser install was too slow locally and was skipped; alias/adapter warnings remain; SQLite declined by user and not implemented.
- 2026-12-16: T07 complete: ten ordered levels, short tutorial, on-device Dexie attempt/progress storage and an offline service worker wired into the lab UI. Next: T08 AI lab partner and 18+ gate. Known: Playwright still skipped locally; alias/adapter warnings remain; SvelteKit 3 service-worker API required `$app/manifest` + `$app/env`.
- 2026-12-16: T08 complete: allowlisted server AI context, optional Gemini remote command, rule-based offline fallback, per-session rate limit, 18+ confirmation gate and AI partner panel. Next: T09 3D bench and view switch. Known: no live paid AI call made locally; alias/adapter warnings and skipped Playwright remain.
- 2026-12-16: T09 complete: lazy-loaded Threlte bench with orbit/zoom, reset camera, accessible pin probe panel, shared-store view switch and WebGL/low-FPS fallback to 2D. Next: T10 sequential circuits and race faults. Known: Playwright browser smoke still skipped locally; alias/adapter warnings remain; 3D was validated by type check/build and pure tests, not a real browser GPU run.
- 2026-12-16: T10 complete: stateful SR latch, DFF, JKFF, 2-bit counter and clock in the pure simulator, C3 presets and levels, F4 delay faults, and probe history replay for sequential attempts. Next: T11 logic analyzer. Known: timing UI is still the basic 10-unit-per-probe step until T11; Playwright smoke remains skipped; alias/adapter warnings remain.
- 2026-12-16: T11 complete: accessible multi-channel analyzer with zoom, cursor, waveform cells and time-stamped probes; pure trace builder and time-aware suspect replay. Next: T12 analog engine, presets and F5-F6. Known: Playwright browser smoke still skipped locally; alias/adapter warnings remain.
- 2026-12-16: T12 complete: pure-TS MNA analog solver with ideal op-amps, RC AC response and waveform sampling; C4 presets, F5 floating-ground and F6 loading faults, analog validity/suspect filtering and greedy benchmark. Next: T13 oscilloscope. Known: analog flag stays off until the UI lands; Playwright browser smoke still skipped locally; alias/adapter warnings remain.
- 2026-12-16: T13 complete: two-channel oscilloscope with volts/div, time/div, Vpp and frequency measurements, pure scope trace/measurer, and faulted analog preset demo behind `flags.analog`. Next: T14 server data, teacher sign-in, classes and assignments. Known: scope demo is a standalone C4 preset panel (not level wiring yet); Playwright browser smoke still skipped locally; alias/adapter warnings remain.
- 2026-12-16: T14 complete: Drizzle school schema with cascading deletes, allowlisted teacher sign-in, join-code classes, nickname-only student tokens, assignment builder and teacher/student remote functions, plus a validated attempt event log with server-side score recomputation. Next: T15 dashboard, replay and export. Known: correctness still comes from the local simulator's event log (no server replay against a stored fault yet); assignment-to-lab execution lands with T15/T17. Playwright browser smoke still skipped locally; alias/adapter warnings remain.
- 2026-12-16: T15 complete: teacher dashboard with scores, common wrong diagnoses and students needing attention; keyboard-accessible step-by-step attempt replay from the stored event log; CSV download and a print-friendly report, all behind re-checked teacher ownership. Next: T16 custom builder, challenge links and skill map. Known: CSV/report cover attempt data only; no live browser run (Playwright still skipped locally); alias/adapter warnings remain.
- 2026-12-17: T16 complete: custom digital circuit builder with validation (rejects two outputs on one net), local save/load (Dexie v2), challenge links that encode circuit+seed only (no hidden fault), and a skill-map view from levels/progress. Next: T17 live challenge and feedback drafts. Known: builder is form/list based (no drag canvas); challenge runs in the main lab without affecting level progress; Playwright browser smoke still skipped locally; alias/adapter warnings remain.

- 2026-12-17: T17 complete: anonymised teacher projector view for an assignment (live-updating every 5s via polling/invalidateAll, no nicknames) behind `liveChallenge`, plus AI-drafted teacher feedback from visible attempt facts with explicit save/send (never automatic). Next: T18 freeze, bug fixes, run TEST-PLAN. Known: live challenge is aggregate projector polling (no separate DB session/start state) to avoid post-T14 schema change; Playwright/browser smoke still skipped locally; alias/adapter warnings remain.

- 2026-12-17: T18 complete: froze feature set (all flags on; no unfinished features exposed), fixed live projector polling to 3s (updates within 5s), wired optional Gemini drafting for teacher feedback with local fallback, and ran the automated TEST-PLAN suites (digital exhaustive, analog theory, faults/scoring, DB/auth/input). 138 unit tests pass; check/build pass. Known: Playwright e2e and manual device/keyboard/WebGL checks still not run locally (browser install skipped per constraint); alias/adapter warnings remain. Next: T19 README, screenshots, disclosure.
