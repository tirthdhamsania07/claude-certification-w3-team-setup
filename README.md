# Shared Claude Code setup for a team

This repo is a small example of how a team can share Claude Code instructions through git. It contains a tiny user-directory app with no dependencies (Node 20 or newer) and four config files:

- `CLAUDE.md` at the root: the rules for every session.
- `src/api/CLAUDE.md`: extra rules for the API folder.
- `.claude/rules/frontend-components.md`: rules for files under `src/components/`.
- `.claude/commands/review-diff.md`: adds the `/review-diff` command.

## Run the app

```bash
npm test          # run the tests (17 of them)
npm run check     # syntax-check the source files
```

## How the config loads

The root `CLAUDE.md` loads when Claude starts. The API `CLAUDE.md` and the frontend rule load only when Claude opens a matching file, and they stay in context for the rest of that session. Loaded files are added together; they don't replace each other.

Keep in mind that these files are guides, not hard rules. If something must never happen, enforce it with permissions or a hook.

## Using `/review-diff`

```text
/review-diff              review everything not yet committed
/review-diff --staged     review staged changes only
/review-diff src/api      review pending changes under a path
```

Only a person can start this command, not Claude. It blocks edit tools and pre-approves the read-only commands it needs, so it can review your diff without changing files. On a clean tree it replies "No pending changes to review." and stops. It is still not a security sandbox, so anything that must be impossible belongs in permissions or a hook.

## Did it work?

Yes. `npm test` passes all 17 tests, `npm run check` exits 0, and 25 of 25 automated config checks passed in real Claude Code sessions. The checks showed the root file loading at startup, the API file and frontend rule loading only when a matching file is read, and `/review-diff` catching two planted bugs while leaving the files untouched. Full write-up: [`evidence/VERIFICATION.md`](evidence/VERIFICATION.md).

To run the checks yourself (clean working tree, logged-in Claude Code CLI):

```bash
node scripts/verify.mjs
```

That is the whole setup. If you want the details of every config option, see [Memory and CLAUDE.md](https://code.claude.com/docs/en/memory), [Skills and custom commands](https://code.claude.com/docs/en/skills), and [Settings and permissions](https://code.claude.com/docs/en/settings).
