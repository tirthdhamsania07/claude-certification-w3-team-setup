# Claude Code team setup — sample repo (W3 lab)

A small sample repository that shows how a team shares Claude Code behaviour through files committed to git: a `CLAUDE.md` hierarchy, a path-scoped rule and one custom slash command. The sample app is a deliberately tiny, zero-dependency Node 20+ ESM user-directory project, so every rule in the config can be checked against real code.

## Quick start

There is no install step. You need Node 20 or newer.

| Command | What it does |
|---|---|
| `npm test` | Runs the full suite (17 tests) with Node's built-in test runner. |
| `npm run check` | Syntax-checks every file in `src/`. |
| `node --test test/api/users.test.js` | Runs one test file. |

## What is configured

| Layer | File | Audience | When it loads | Purpose |
|---|---|---|---|---|
| Managed policy | *(organization, outside this repo)* | Everyone on managed machines | At launch | Org-wide rules and security policy. |
| User | `~/.claude/CLAUDE.md` | One developer, all projects | At launch | Personal preferences. Not in this repo. |
| **Project** | `CLAUDE.md` | Team, committed | At launch | Commands, layout, house rules, testing rules, working agreements. |
| Local | `CLAUDE.local.md` | One developer, this repo | At launch, if present | Personal project notes. Gitignored; never committed. |
| **Subfolder** | `src/api/CLAUDE.md` | Team, committed | On demand, when Claude reads, writes or edits a file in `src/api/` | API-only rules: response shape, `ApiError` codes, validation, defensive copies. |
| **Path rule** | `.claude/rules/frontend-components.md` | Team, committed | On demand, when Claude reads a file matching `src/components/**/*.js` | Component-only rules: pure HTML-string views, escape every dynamic value, no API imports, limited variants. |
| **Slash command** | `.claude/commands/review-diff.md` | Team, committed | When a developer types `/review-diff` | Read-only review of pending changes, grouped by severity. |

### How the hierarchy loads

- Files are **concatenated into context, not overriding each other**. Content is ordered from higher directories down, so instructions closer to the files being touched are read later.
- The root `CLAUDE.md` loads at launch. `src/api/CLAUDE.md` and the `paths:` rule are **lazy**: they load only when Claude touches a matching file.
- Once a lazy file has loaded in a session it stays in context for that session. Use a fresh session or `/clear` to observe lazy loading again.
- Rules in `.claude/rules/` without `paths:` frontmatter load at launch, like `.claude/CLAUDE.md`. `paths` is the only frontmatter field a rule reads.
- `CLAUDE.md` files and rules are **instructions, not enforcement**. If something must never happen (no pushes to `main`, no edits to migrations), put it in permissions or a hook in `.claude/settings.json` instead.

## The custom slash command: `/review-diff`

```text
/review-diff                 review everything pending against HEAD
/review-diff --staged        review only staged changes
/review-diff src/api         review pending changes under src/api
```

What the file controls:

- `disable-model-invocation: true` — Claude cannot start this workflow on its own; a developer has to type it.
- `disallowed-tools: Edit Write NotebookEdit` — file-editing tools are denied while the command's turn is active.
- `allowed-tools` — pre-approves only the read-only tools the workflow needs: `Read`, `Grep`, `Glob`, `git status`, `git diff`, `git log`, `npm test` and `npm run check`.
- `$ARGUMENTS` — optional paths or `--staged`. With no arguments it reviews `git diff HEAD`.
- Stop condition — on a clean tree it replies `No pending changes to review.` and stops.

The workflow fits in one Markdown file, so it uses the single-file `.claude/commands/` format. Custom commands and skills now share one mechanism: both `.claude/commands/review-diff.md` and `.claude/skills/review-diff/SKILL.md` would create `/review-diff`. If the workflow ever needs supporting scripts or reference files, move it to `.claude/skills/review-diff/SKILL.md`.

The read-only behaviour is layered: `disable-model-invocation` controls who can start it, `disallowed-tools` denies edits, and the prompt forbids changes. That is strong for a review workflow, but it is not a sandbox. Anything that must be impossible needs a permission deny rule or a `PreToolUse` hook.

## Why these choices

- **A runnable sample, not filler files.** The sample app has tests and real commands, so `CLAUDE.md` can list exact commands instead of generic advice such as "write clean code".
- **Short, specific root file.** `CLAUDE.md` is 35 lines. Specific, checkable rules ("escape every dynamic value with `escapeHtml`", "run `npm test` and `npm run check`") change behaviour; vague ones only consume context.
- **Two ways to scope, used for different things.**
  - `src/api/CLAUDE.md` follows a folder: it applies to everything in `src/api/` and is easy to find next to the code.
  - `.claude/rules/frontend-components.md` uses `paths: ["src/components/**/*.js"]`: it follows a file pattern rather than one directory, so the same pattern can later cover `**/*.test.jsx` or `packages/ui/**/*.tsx` across the repo.
- **Manual-only and read-only command.** A review command should run when asked and leave the tree untouched; `disable-model-invocation`, `disallowed-tools` and a limited `allowed-tools` list express that in config instead of relying on prose.

## Verify it yourself

The evidence from the real Claude Code run is in [`evidence/VERIFICATION.md`](evidence/VERIFICATION.md): fresh headless sessions, an `InstructionsLoaded` hook log showing which files loaded and why, raw outputs, and the `/review-diff` result on a seeded buggy diff.

To rerun it:

```bash
# needs Node 20+, git and a logged-in Claude Code CLI; start from a clean working tree
node scripts/verify.mjs
```

`scripts/verify.mjs` checks that the working tree is clean, creates a throwaway `git worktree` at `HEAD`, runs the probes with `claude -p` and an `InstructionsLoaded` hook, writes new files under `evidence/`, and exits non-zero if any automated check fails.

## Layout

```text
CLAUDE.md                          project instructions (loads at launch)
README.md                          this file
package.json                       scripts: npm test, npm run check (no dependencies)
src/
  api/
    CLAUDE.md                      API folder instructions (loads on demand)
    users.js                       ApiError + createUserService
  components/
    escape.js                      escapeHtml
    Button.js                      renderButton
    UserCard.js                    renderUserCard
test/
  api/users.test.js                API behaviour and errors
  components/escape.test.js
  components/button.test.js
  components/user-card.test.js
.claude/
  rules/frontend-components.md     path-scoped rules for src/components/**/*.js
  commands/review-diff.md          custom slash command /review-diff
scripts/
  log-instructions.mjs             InstructionsLoaded hook logger
  verify.mjs                       runs the probes and checks the hook log
evidence/
  VERIFICATION.md                  method, probe table, results, limits
  instructions-loaded.jsonl        hook log from the recorded run
  summary.json                     versions + automated check results
  raw/                             raw claude -p JSON, npm output, seeded patch
  fixtures/review-sample.patch     seeded buggy diff used for the review probe
  captures/                        rendered evidence cards
```

## Docs

- Memory and `CLAUDE.md`: <https://code.claude.com/docs/en/memory>
- Skills and custom commands: <https://code.claude.com/docs/en/skills>
- Hooks (`InstructionsLoaded`): <https://code.claude.com/docs/en/hooks>
- Settings and permissions: <https://code.claude.com/docs/en/settings>
