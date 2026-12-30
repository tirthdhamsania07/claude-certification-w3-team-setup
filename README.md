# Shared Claude Code setup for a team

- A small sample repo showing how a team shares Claude Code instructions through git.
- A tiny user-directory app in plain JavaScript (ESM), no dependencies, Node 20 or newer.

## ➤ Run the app

- `npm test` — run the 17 tests.
- `npm run check` — syntax-check the source files.

## ➤ What is where

- `CLAUDE.md` — project instructions for every session.
- `src/api/CLAUDE.md` — extra rules for the API folder.
- `.claude/rules/frontend-components.md` — rules for files under `src/components/`.
- `.claude/commands/review-diff.md` — the `/review-diff` command.
- `src/api/users.js` — `ApiError` and `createUserService`.
- `src/components/` — `escape.js`, `Button.js` and `UserCard.js`.
- `test/` — tests for the code.
- `scripts/` — instruction-loading logger and verification runner.
- `evidence/` — verification write-up, hook log, raw outputs and capture cards.

## ➤ How the config loads

- Root `CLAUDE.md` loads when Claude starts.
- `src/api/CLAUDE.md` loads when Claude opens a file in `src/api/`.
- The frontend rule loads when Claude opens a file matching `src/components/**/*.js`.
- Loaded files add together; they do not replace each other.
- These files are guides, not hard rules. Use permissions or a hook for anything that must never happen.

## ➤ Using `/review-diff`

- `/review-diff` — review everything not yet committed.
- `/review-diff --staged` — review staged changes only.
- `/review-diff src/api` — review pending changes under a path.
- Only a person can start it; Claude cannot run it on its own.
- It blocks edit tools and pre-approves the read-only commands it needs, so it will not change files.
- On a clean tree it replies "No pending changes to review." and stops.
- It is not a security sandbox. Hard limits belong in permissions or a hook.

## ➤ Did it work?

- `npm test` — 17 of 17 passed.
- `npm run check` — exit 0.
- Config checks — 25 of 25 passed in real headless Claude Code sessions.
- They showed only the root file loads at startup, the API file and frontend rule load on demand, and `/review-diff` catches two planted bugs without touching files.
- Details: [`evidence/VERIFICATION.md`](evidence/VERIFICATION.md).
- Rerun: `node scripts/verify.mjs` (from a clean working tree, with a logged-in Claude Code CLI).

## ➤ Docs

- Memory and `CLAUDE.md`: <https://code.claude.com/docs/en/memory>
- Skills and custom commands: <https://code.claude.com/docs/en/skills>
- Hooks (`InstructionsLoaded`): <https://code.claude.com/docs/en/hooks>
- Settings and permissions: <https://code.claude.com/docs/en/settings>
