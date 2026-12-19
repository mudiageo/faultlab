# AI use and tools (keep updated, list only what was used)

- Planning: Claude (this kit); OpenCode task planning from `AGENTS.md` and `TASKS.md`
- Coding agent: OpenCode Big Pickle (`opencode/big-pickle`), with the Svelte MCP CLI/autofixer for Svelte files
- AI in the app: optional Gemini API (`AI_MODEL`, default `gemini-2.5-flash`) behind `AI_API_KEY`; offline/error fallback is rule-based. No live paid call was made during local development.
- Teacher feedback drafts: optionally drafted via the configured Gemini API from visible attempt facts only (no hidden fault), falling back locally; teacher must edit and explicitly mark as sent. No live paid call was made during local development.
- Libraries: SvelteKit, Svelte 5 runes, Vite+, Tailwind v4, Vitest, Playwright, Dexie, Drizzle, Better Auth, Threlte, Three.js, `@sveltejs/mcp` (development only)
- Analog engine: custom pure-TypeScript modified nodal analysis solver in `src/lib/sim/analog`; no ngspice, eecircuit-engine or other SPICE library was added
- Teacher access: Better Auth email/password with a `TEACHER_EMAILS` allowlist; student join uses nickname-only tokens. No external account or paid service was created locally.
- Services and hosting: GitHub repository only so far; production host not selected (adapter-auto warns locally)
- Demo media workflow (manual GitHub Actions): Playwright Chromium recording script (`scripts/record-demo.mjs`), ffmpeg composition (`scripts/make-demo-video.sh`), and optional ElevenLabs text-to-speech narration (`scripts/make-narration.sh`) when `ELEVENLABS_API_KEY` is provided as a secret/env; no narration generated locally.
- 3D models, icons, sounds: none added yet
- What I did myself and can explain: product/spec decisions, feature selection, local testing/validation, and review of all generated code/changes
