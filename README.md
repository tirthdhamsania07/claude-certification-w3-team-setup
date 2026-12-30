# A shared Claude Code setup for a team

This is a small sample repo we use to show how a team can share Claude Code instructions through git. It contains a `CLAUDE.md` at the root, another one inside `src/api/`, a path-scoped rule for `src/components/`, and one custom slash command, `/review-diff`.

The app is a tiny user directory written in plain JavaScript (ESM). It has no dependencies and runs on Node 20 or newer, so you can clone the repo and run the tests straight away:

```bash
npm test                             # run all 17 tests
npm run check                        # syntax-check every file in src/
node --test test/api/users.test.js   # run a single test file
```

## How the configuration is organised

- **`CLAUDE.md`** (repo root) loads at the start of every session. It gives Claude the real commands, the folder layout, the house rules (ESM, named exports, no new dependencies) and what to check before calling work done.
- **`src/api/CLAUDE.md`** is loaded only when Claude works with a file under `src/api/`. It explains the API rules: success responses are `{ data }` (lists add `meta`), expected failures throw `ApiError` with a code and HTTP status, inputs are validated and normalised, and stored objects are never handed out by reference.
- **`.claude/rules/frontend-components.md`** is scoped by a `paths` pattern, `src/components/**/*.js`. It loads only when Claude touches a matching file. Components should be pure functions that return HTML strings, escape every dynamic value with `escapeHtml`, and never import from `src/api/` or touch the DOM. Button variants are limited to `primary`, `secondary` and `danger`.
- **`.claude/commands/review-diff.md`** adds the `/review-diff` command. A person has to run it, and it reviews pending changes without editing anything.

There are a few other layers Claude Code can load, though none of them are committed here: a user-level `~/.claude/CLAUDE.md` for your own preferences across all projects, a gitignored `CLAUDE.local.md` for personal notes in this repo, and an organization policy file.

Files that load are added to context together; they do not override each other. The root `CLAUDE.md` is there from the start. The API file and the frontend rule show up only when Claude reads a matching file, and they stay in context for the rest of that session. If you want to watch that happen, start a fresh session or run `/clear`. Also remember that these files are instructions, not enforcement. If something must never happen, put it in permissions or a hook in `.claude/settings.json`.

## Using `/review-diff`

```text
/review-diff               review everything pending against HEAD
/review-diff --staged      review only staged changes
/review-diff src/api       review pending changes under src/api
```

With no arguments, Claude looks at `git diff HEAD` and reviews the result in full. You can pass paths or `--staged` to narrow it down. If the working tree is clean, it replies `No pending changes to review.` and stops.

A few settings in the command file control how it runs:

- `disable-model-invocation: true` means only a person can start it. Claude cannot decide to run it on its own.
- `disallowed-tools: Edit Write NotebookEdit` blocks those editing tools while the command is active.
- `allowed-tools` pre-approves the read-only tools the review needs (`Read`, `Grep`, `Glob`, `git status`, `git diff`, `git log`, `npm test`, `npm run check`). This is only pre-approval, not a restriction. Unlisted Bash commands simply go through the normal permission flow: you get a prompt in an interactive session, and they are denied in a non-interactive run. Blocking comes from `disallowed-tools` and your permission settings.

That is careful enough for a review command, but it is not a sandbox. Anything that must be impossible for Claude belongs in a permission deny rule or a `PreToolUse` hook.

We kept the command in the single-file `.claude/commands/` format because the whole workflow fits in one Markdown file. Custom commands and skills now use the same mechanism, so `.claude/skills/review-diff/SKILL.md` would also create `/review-diff`. Move it there only if it ever needs supporting scripts or reference files.

## How we checked it

A real run on Claude Code 2.1.358 and Node 24.24.0 passed 25 of 25 automated checks. `npm test` passed 17 of 17 tests and `npm run check` exited 0.

The checks covered these questions: does only the root `CLAUDE.md` load at startup? Does reading a file in `src/api/` bring in `src/api/CLAUDE.md` but not the frontend rule? Does reading a component bring in the frontend rule but not the API file? And does `/review-diff` catch two bugs we planted on purpose (an unescaped button label and an email that is no longer lowercased), cite the rules it used, and leave the working tree untouched? It did.

You can read the full write-up in [`evidence/VERIFICATION.md`](evidence/VERIFICATION.md). The raw outputs are in `evidence/raw/`, and the hook log is `evidence/instructions-loaded.jsonl`. To repeat the run yourself, start from a clean working tree with Node 20+, git and a logged-in Claude Code CLI:

```bash
node scripts/verify.mjs
```

The script creates a temporary git worktree at `HEAD`, runs fresh `claude -p` sessions with an `InstructionsLoaded` hook, writes the results under `evidence/`, and exits with an error if any check fails.

## What is where

```text
CLAUDE.md                     project instructions
src/api/CLAUDE.md             API folder instructions
.claude/rules/frontend-components.md   rule for src/components/**/*.js
.claude/commands/review-diff.md        the /review-diff command
src/api/users.js              ApiError and createUserService
src/components/               escape.js, Button.js, UserCard.js
test/                         tests for the code above
scripts/                      InstructionsLoaded logger and verification runner
evidence/                     VERIFICATION.md, hook log, raw outputs, cards
```

Useful docs:

- Memory and `CLAUDE.md`: <https://code.claude.com/docs/en/memory>
- Skills and custom commands: <https://code.claude.com/docs/en/skills>
- Hooks (`InstructionsLoaded`): <https://code.claude.com/docs/en/hooks>
- Settings and permissions: <https://code.claude.com/docs/en/settings>
