# Claude Code team setup — sample repo (W3 lab)

A small sample repository that shows how a team shares Claude Code behaviour through files committed to git. The sample app is a tiny, zero-dependency Node 20+ ESM user-directory project, so every rule can be checked against runnable code.

## Overview

- **Root `CLAUDE.md`** — commands, layout, house rules and testing rules for every session.
- **`src/api/CLAUDE.md`** — API-only rules, loaded on demand for files in `src/api/`.
- **`.claude/rules/frontend-components.md`** — component rules scoped by path to `src/components/**/*.js`.
- **`.claude/commands/review-diff.md`** — `/review-diff`, a read-only review of pending changes.

## Quick start

No install step; only Node 20 or newer.

| Command | What it does |
|---|---|
| `npm test` | Runs the test suite with Node's built-in test runner. |
| `npm run check` | Syntax-checks every file in `src/`. |
| `node --test test/api/users.test.js` | Runs one test file. |

**Verified:** `npm test` 17/17 passed, `npm run check` exit 0, and 25/25 automated config checks passed in fresh headless Claude Code sessions. Details: [`evidence/VERIFICATION.md`](evidence/VERIFICATION.md).

## Configuration explained

| Layer | File | Loads when | Purpose |
|---|---|---|---|
| **Project** | `CLAUDE.md` | At launch | Commands, layout, house rules, testing rules, working agreements. |
| **Subfolder** | `src/api/CLAUDE.md` | On demand: Claude reads, writes or edits a file in `src/api/` | API-only rules: `{ data }` response shape, `ApiError` codes, validation, defensive copies. |
| **Path rule** | `.claude/rules/frontend-components.md` (`paths: ["src/components/**/*.js"]`) | On demand: Claude reads a matching file | Component-only rules: pure HTML-string views, escape every dynamic value, no API imports, limited variants. |
| **Slash command** | `.claude/commands/review-diff.md` | When a developer types `/review-diff` | Read-only review of pending changes, grouped by severity. |
| Local (optional) | `CLAUDE.local.md` (gitignored) | At launch, if present | Personal notes; never committed. |
| User / managed | `~/.claude/CLAUDE.md`, org policy | At launch, before project files | Personal preferences / org-wide rules; outside this repo. |

How loading works:

- All loaded files are concatenated into context, not overriding each other; instructions closer to the files being touched are read later.
- The root `CLAUDE.md` loads at launch. `src/api/CLAUDE.md` and the `paths:` rule load lazily when Claude touches a matching file, and stay in context for the rest of that session. Use a fresh session or `/clear` to see lazy loading again.
- `paths` is the only frontmatter field a rule reads. Rules without `paths` load at launch.
- These files are guidance, not enforcement. If something must never happen, use permissions or a hook in `.claude/settings.json`.

## The custom slash command: `/review-diff`

```text
/review-diff                 review everything pending against HEAD
/review-diff --staged        review only staged changes
/review-diff src/api         review pending changes under src/api
```

What the file controls:

- `disable-model-invocation: true` — only a developer can start it; Claude cannot.
- `disallowed-tools: Edit Write NotebookEdit` — those editing tools are denied while the command's turn is active.
- `allowed-tools` — pre-approves the read-only tools the workflow needs (`Read`, `Grep`, `Glob`, `git status`, `git diff`, `git log`, `npm test`, `npm run check`). It **does not restrict** other tools: unlisted Bash commands fall back to the normal permission flow (a prompt interactively, denied in non-interactive runs). Blocking comes from `disallowed-tools` and your permission settings.
- `$ARGUMENTS` — optional paths or `--staged`; no arguments means `git diff HEAD`.
- Clean tree — replies `No pending changes to review.` and stops.

That is strong for a review workflow but still not a sandbox. Anything that must be impossible needs a permission deny rule or a `PreToolUse` hook.

The command uses the single-file `.claude/commands/` format. Custom commands now share a mechanism with skills: `.claude/skills/review-diff/SKILL.md` would also create `/review-diff`. Move it there only if it ever needs supporting scripts or reference files.

## Verify it yourself

```bash
# needs Node 20+, git and a logged-in Claude Code CLI; start from a clean working tree
node scripts/verify.mjs
```

The script creates a throwaway `git worktree` at `HEAD`, runs fresh headless `claude -p` sessions with an `InstructionsLoaded` hook, writes results under `evidence/`, and exits non-zero if any check fails. The recorded run, design notes and limits are in [`evidence/VERIFICATION.md`](evidence/VERIFICATION.md); raw outputs are in `evidence/raw/` and the hook log is `evidence/instructions-loaded.jsonl`.

## Layout and docs

```text
CLAUDE.md / src/api/CLAUDE.md                 CLAUDE.md hierarchy
.claude/rules/frontend-components.md          path-scoped rule (src/components/**/*.js)
.claude/commands/review-diff.md               custom slash command /review-diff
src/api/users.js                              ApiError + createUserService
src/components/{escape,Button,UserCard}.js    pure HTML-string views
test/                                         api/users.test.js + 3 component test files
scripts/{log-instructions,verify}.mjs         InstructionsLoaded logger + probe runner
evidence/                                     VERIFICATION.md, raw outputs, captured cards
```

- Memory and `CLAUDE.md`: <https://code.claude.com/docs/en/memory>
- Skills and custom commands: <https://code.claude.com/docs/en/skills>
- Hooks (`InstructionsLoaded`): <https://code.claude.com/docs/en/hooks>
- Settings and permissions: <https://code.claude.com/docs/en/settings>
