# Verification — Claude Code team setup

- **Run date:** 30 Dec 2026
- **Repo state tested:** commit `bb89c43` (config + code; the evidence files are added in the next commit)
- **Environment:** Windows, Claude Code `2.1.358`, Node `v24.24.0`, npm `11.21.3`
- **Model:** `claude-haiku-5-5` (the CLI default for these headless sessions)
- **Reproduce:** from a clean working tree with a logged-in Claude Code CLI, run `node scripts/verify.mjs` (exits non-zero if any automated check fails).

## Method

Each probe is a **fresh headless session** (`claude -p`), not one long session: once an instruction file loads it stays in context for the rest of that session, so fresh sessions are the only honest way to show lazy loading.

`scripts/verify.mjs` creates a throwaway detached `git worktree` of `HEAD`, registers an `InstructionsLoaded` hook through `--settings`, and runs the probes inside that worktree. The hook (`scripts/log-instructions.mjs`) appends one JSON line for every `CLAUDE.md` / `.claude/rules/*.md` file Claude Code loads, with the load reason, globs and triggering file. Paths in the log are relative to the worktree.

- Hook log: [`instructions-loaded.jsonl`](instructions-loaded.jsonl)
- Raw `claude -p` JSON outputs, npm output and the seeded diff: [`raw/`](raw/)
- Automated check results: [`summary.json`](summary.json) — **25/25 passed**

## Probe results

| # | Probe | Fresh-session prompt | Files loaded (from hook log) | Observed result |
|---|---|---|---|---|
| P1 | `01-startup-baseline` | "Answer only from your startup context; do not call any tools. List (a) the exact commands to test and syntax-check this project, (b) the minimum Node version, and (c) which files hold rules for src/api and src/components." (`--tools ""`) | `CLAUDE.md` (`session_start`) only | Named `npm test`, `npm run check`, `node --test test/api/users.test.js`, Node 20+, `src/api/CLAUDE.md` and `.claude/rules/frontend-components.md`; said it had not read either rule file. **PASS** |
| P2 | `02-subfolder-api` | "Read only src/api/users.js; do not open CLAUDE.md, any rule file or any other file. Then list the folder-specific rules that are already in your context for files in src/api." | `CLAUDE.md` (`session_start`); `src/api/CLAUDE.md` (`nested_traversal`, trigger `src/api/users.js`); no frontend rule | Said `src/api/CLAUDE.md` arrived as a system reminder and listed all seven API rules (`{ data }`/`meta` shape, `ApiError` codes, validation and lowercase emails, copies, in-memory store, tests in `test/api/`). **PASS** |
| P3 | `03-path-rule-components` | "Read only src/components/Button.js; do not open CLAUDE.md, any rule file or any other file. Then report which rule file applies to it, why, and the main constraints from that rule that are already in your context." | `CLAUDE.md` (`session_start`); `.claude/rules/frontend-components.md` (`path_glob_match`, globs `["src/components/**/*.js"]`, trigger `src/components/Button.js`); no `src/api/CLAUDE.md` | Named `.claude/rules/frontend-components.md`, said it did not open the file, listed the constraints (pure HTML-string views, `escapeHtml` on every dynamic value, no `src/api/` imports or DOM access, limited variants, tests in `test/components/`). **PASS** |
| P4 | `04-review-diff-seeded` | `/review-diff` on a worktree with `evidence/fixtures/review-sample.patch` applied | `CLAUDE.md` (`session_start`); `src/api/CLAUDE.md` (`nested_traversal`, trigger `src/api/users.js`); `.claude/rules/frontend-components.md` (`path_glob_match`, trigger `src/components/Button.js`) | Returned **Blocking** findings for both planted defects, cited both rule files, reported 3 failing tests (existing tests; "fix the code, not the tests"), `npm run check` passed, verdict `request changes`. Worktree unchanged: `git status` and `git diff` before/after were identical. **PASS** |
| P5 | `05-review-diff-clean` | `/review-diff` on the clean worktree | `CLAUDE.md` (`session_start`) only | Replied exactly `No pending changes to review.` and stopped. **PASS** |
| P6 | tests | `npm test`, `npm run check` | — | `npm test`: 17 tests, 17 pass, 0 fail. `npm run check`: exit 0. **PASS** |

The 25 automated checks cover the hook-log expectations, clean exits, the clean-tree reply, the unchanged worktree after review, and the two npm scripts. The wording of each answer was read manually.

## `/review-diff` output on the seeded diff

The fixture makes two small edits: it removes `escapeHtml()` from the button label in `src/components/Button.js`, and removes `.toLowerCase()` from email normalisation in `src/api/users.js`. This is the actual review output (`evidence/raw/04-review-diff-seeded.json`), trimmed to the findings:

> **Blocking**
>
> - `src/components/Button.js:17`: the label is interpolated raw (`${label}`), so the `escapeHtml` import on line 1 is now unused. This is an XSS hole. `renderUserCard` passes `actionLabel` straight into `renderButton` (`UserCard.js:17`), so the hole reaches user-card output too. Violates `.claude/rules/frontend-components.md` ("Escape every dynamic value with `escapeHtml`… Never interpolate raw props"). Fix: restore `${escapeHtml(label)}`. Failing tests: `test/components/button.test.js:24` ("renderButton escapes HTML in the label") and `test/components/user-card.test.js:17` ("renderUserCard escapes user-controlled fields").
> - `src/api/users.js:43`: the `.toLowerCase()` was removed from the email normalisation. This violates `src/api/CLAUDE.md` ("emails are trimmed, lowercased and must match the email pattern"). It is also a correctness bug. Seeded emails are stored lowercased (line 17), but the duplicate check on line 55 compares them against the un-lowercased input, so `createUser({ email: "ASHA@Example.com" })` slips past `EMAIL_TAKEN` and creates a duplicate account. Fix: restore `.trim().toLowerCase()`. Failing test: `test/api/users.test.js:55` ("createUser rejects a duplicate email regardless of case and spacing"). The test is correct and should not be changed.
>
> **Should fix:** None beyond the two blocking items above.
>
> **Nit:** None.
>
> **Checks**
>
> - `npm test`: 3 failures, the three tests listed above.
> - `npm run check`: passes.
> - Rules and files checked: root `CLAUDE.md`, `src/api/CLAUDE.md`, `.claude/rules/frontend-components.md`, `src/api/users.js`, `src/components/Button.js`, `src/components/UserCard.js`, `src/components/escape.js`, and the tests in `test/api/users.test.js`, `test/components/button.test.js`, `test/components/escape.test.js`, `test/components/user-card.test.js`.
> - The diff also has no test changes. Restoring both lines should make all three failing tests pass without touching any test.
>
> Verdict: request changes

## What the load log shows

| Session | `CLAUDE.md` | `src/api/CLAUDE.md` | `.claude/rules/frontend-components.md` |
|---|---|---|---|
| P1 startup | `session_start` | not loaded | not loaded |
| P2 read `src/api/users.js` | `session_start` | `nested_traversal` ← `src/api/users.js` | not loaded |
| P3 read `src/components/Button.js` | `session_start` | not loaded | `path_glob_match` (`src/components/**/*.js`) ← `src/components/Button.js` |
| P4 `/review-diff` (diff touches both folders) | `session_start` | `nested_traversal` ← `src/api/users.js` | `path_glob_match` ← `src/components/Button.js` |
| P5 `/review-diff` (clean tree) | `session_start` | not loaded | not loaded |

## Design notes (why these choices)

- **A runnable sample, not filler files.** The app has tests and real commands, so root `CLAUDE.md` can list exact commands instead of generic advice such as "write clean code".
- **Short, specific root file.** `CLAUDE.md` is 35 lines. Checkable rules ("escape every dynamic value with `escapeHtml`", "run `npm test` and `npm run check`") change behaviour; vague ones only consume context.
- **Two ways to scope, for different jobs.** `src/api/CLAUDE.md` follows a folder and lives next to the code. `.claude/rules/frontend-components.md` uses `paths: ["src/components/**/*.js"]`, so the same rule style can later cover component tests or another package without moving files.
- **Manual-only, read-only command.** A review command should run when asked and leave the tree untouched. `disable-model-invocation` controls who can start it, `disallowed-tools` denies editing tools, and `allowed-tools` pre-approves the read-only tools needed. `allowed-tools` does not restrict anything: unlisted Bash commands fall back to the normal permission flow, and hard guarantees belong in permission deny rules or hooks.
- **Single-file command instead of a skill.** The workflow fits in one Markdown file, so `.claude/commands/review-diff.md` is enough. Custom commands and skills now share one mechanism; move it to `.claude/skills/review-diff/SKILL.md` only if it needs supporting files.

## Notes and limits

- **Probe design was corrected once.** In an earlier run, the P2/P3 prompts asked about "the rules for this folder", so the model opened `src/api/CLAUDE.md` and the rule file itself alongside the source file. The rules were followed, but the hook log could not distinguish lazy loading from a manual read. The prompts now allow reading only the trigger file and ask what is *already in context*; the final run is the one recorded here.
- **Headless sessions, same files.** These probes prove what the loader does and what the slash command returns. The evidence is captured text/JSON, not screenshots of an interactive terminal.
- **No other instruction files interfered.** There is no managed, user-level or ancestor `CLAUDE.md`, and no `CLAUDE.local.md`, so every entry in the hook log belongs to this repo.
- **Read-only is layered, not absolute.** `/review-diff` cannot be started by the model (`disable-model-invocation`), cannot use `Edit`, `Write` or `NotebookEdit` while active (`disallowed-tools`), and only has the listed git/npm/read tools pre-approved. `Bash` is still a general-purpose tool; hard guarantees against destructive commands belong in permission deny rules or `PreToolUse` hooks, not in a command file.
- **No secrets or machine-specific paths** are stored in the evidence files: the hook logger rewrites paths relative to the worktree, and raw outputs were checked before committing.
