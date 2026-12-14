# AGENTS.md

FaultLab (working name): a digital/analog fault-finding lab for Ryze Hacks 2026.

## Start of every session

1. Read this file, `TASKS.md` (including the log at the bottom), then the doc the task points to.
2. Take the first unchecked task whose dependencies are done.

## End of every task

1. Run type check, tests and build. All must pass.
2. Tick the task, add one log line (date, what changed, what is next, known bugs).
3. Commit with the task ID, e.g. `T04: fault engine`.

## Stack

SvelteKit, Svelte 5 runes, Tailwind v4, shadcn-svelte, Threlte, Svelte Flow, Dexie,
Drizzle + PostgreSQL, Better Auth (teachers only), Vitest, Playwright, pnpm.

## Commands

`pnpm dev`, `pnpm check`, `pnpm test`, `pnpm build` (create these scripts in T01).

## Rules

- All project code is written between 10 and 17 December 2026. Never copy code from older projects.
- `src/lib/sim` is pure TypeScript: no Svelte, DOM or rendering imports.
- Both views read one circuit store. No simulation logic inside views.
- The simulator decides correctness. AI output never changes a score.
- Never send the hidden fault to the AI before the attempt ends.
- No secrets in the repo. Keys go in `.env`; keep `.env.example` current.
- Users are 18+ (AI provider terms). Students give a nickname only: no names, emails or birthdays.
- Unfinished features stay behind a flag in `src/lib/flags.ts`.
- Do not add a feature that is not in `docs/SPEC.md`; log the idea instead.
- Record every AI tool, model, API and library in `submission/DISCLOSURE.md`.

## Ask the human before

Paid services, new accounts, deleting data, changing the data model after T14, or deploying to a new host.

## Done means

Acceptance check in the spec passes, tests cover the logic, works at 360px width, keyboard usable.

## Project Configuration

- **Language**: TypeScript
- **Package Manager**: npm
- **Add-ons**: vitest, playwright, tailwindcss, devtools, sveltekit-adapter, drizzle, better-auth, ai-tools, experimental

---

You are able to use the Svelte MCP server, where you have access to comprehensive Svelte 5 and SvelteKit documentation. Here's how to use the available tools effectively:

## Available Svelte MCP Tools:

### 1. list-sections

Use this FIRST to discover all available documentation sections. Returns a structured list with titles, use_cases, and paths.
When asked about Svelte or SvelteKit topics, ALWAYS use this tool at the start of the chat to find relevant sections.

### 2. get-documentation

Retrieves full documentation content for specific sections. Accepts single or multiple sections.
After calling the list-sections tool, you MUST analyze the returned documentation sections (especially the use_cases field) and then use the get-documentation tool to fetch ALL documentation sections that are relevant for the user's task.

### 3. svelte-autofixer

Analyzes Svelte code and returns issues and suggestions.
You MUST use this tool whenever writing Svelte code before sending it to the user. Keep calling it until no issues or suggestions are returned.

### 4. playground-link

Generates a Svelte Playground link with the provided code.
After completing the code, ask the user if they want a playground link. Only call this tool after user confirmation and NEVER if code was written to files in their project.

<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Running Scripts

Run TypeScript and JavaScript files with `vpx <file>`, for example `vpx ./scripts/seed.ts --dry-run`. It handles enums, decorators, JSX, and tsconfig `paths`, so do not add `tsx` or `ts-node` to run scripts. `vpx --watch <file>` reruns the file when a file it uses changes, in place of `tsx watch`. `vp node <file>` runs plain Node.js.

## Tool Versions

Run `vp toolchain` to show versions and relationships in the active Vite+
release. Add a tool name to select part of the graph. For example, run
`vp toolchain vite`. Use `--global` to ignore the local `vite-plus` package. Use
`vp why <package>` to show the package-manager dependency graph.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->
