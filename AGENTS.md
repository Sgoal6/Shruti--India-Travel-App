# Project rules: India Trip Planner

These rules apply to every AI coding assistant working in this repo (Claude Code, Codex, Gemini CLI, Cursor, and others). `CLAUDE.md`, `AGENTS.md` and `GEMINI.md` hold the same rules: change all three together.

## What this project is

A Next.js web app, built during a two-day workshop, that plans trips across India. Features arrive one milestone at a time (M0 → M4). Each milestone has a spec in `docs/`. Build only what the current spec asks for.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- Vercel AI SDK (`ai`) with the Google provider (`@ai-sdk/google`) for every model call
- Zod for every schema: model output, request bodies, and data files
- Deployed on Vercel; every push to `main` goes live

## Secrets and security (non-negotiable)

- The only secret is `GOOGLE_GENERATIVE_AI_API_KEY`. It lives in `.env.local` (never committed) and in Vercel's environment variables. Nowhere else.
- Read the key and call the model **only in server code**: route handlers under `app/api/**`, or server-only modules they import. Never in a client component (`"use client"`).
- Never prefix a secret with `NEXT_PUBLIC_`. Anything with that prefix is sent to every visitor's browser.
- Never print, log, return or hard-code the key, not even in tests or error messages.
- If `.env.local` ever shows up in `git status`, stop and fix `.gitignore` before committing.

## Code conventions

- The model ID lives in one place: `GEMINI_MODEL` in `lib/model.ts`. Import it; never type a model name anywhere else.
- Validate structured model output with a Zod schema (`generateObject` / `Output.object`); never parse free text with regex.
- Data in `data/*.json` is reference data. Read it; don't invent travel times or seasons in prompts or code.
- Keep components small and server-first. Add `"use client"` only where interactivity needs it.
- `npm run build` must pass **without** an API key set. Anything that needs the key runs at request time, not build time.
- Prefer small, reviewable changes. Don't add dependencies, databases, auth or analytics unless the current spec asks for them.

## Workflow

Every feature starts from a one-page spec in `docs/specs/` (copied from `docs/spec-template.md`; see `docs/specs/README.md`).

1. Read the spec. The person writes **Why**, **Done when** and **Not now**.
2. When asked to plan, fill in **Plan** and **Tasks** only, then **stop and wait for approval**. Don't write code before the spec's status is `Approved`.
3. Build one task at a time, with the smallest change that does it, and tick it off in the spec.
4. Run `npm run lint` and `npm run build` before saying a task is done.
5. Review the result against `docs/critic-checklist.md` and the spec's **Check** section.
6. Explain what changed in plain language; participants are learning.

## Commands

- `npm run dev`: local dev server at http://localhost:3000
- `npm run build`: production build (must pass with no key)
- `npm run lint`: ESLint
- `GET /api/health`: checks the Gemini key with one tiny call
- `POST /api/plan`: takes a trip request and returns a day-by-day plan with a budget (used by the home page's trip form). Four agents in `lib/agents/` (season, logistics, budget, culture) run in parallel, then a composer builds the itinerary: each plan is 5 real Gemini calls
- `POST /api/chat`: takes the chat messages, the trip and its plan, and streams an answer (used by the chat under the plan). Each question is a real Gemini call
- `GET /api/rates?to=USD`: the exchange rate from rupees for the budget table's currency menu (Frankfurter API, European Central Bank rates; no key, no Gemini call)

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
