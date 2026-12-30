# Project instructions

Sample user-directory app used to practise a shared Claude Code setup for a team. It is plain JavaScript (ESM) with zero dependencies and runs on Node 20 or newer. There is no install step.

## Commands

- `npm test` — run the full test suite with Node's built-in test runner.
- `npm run check` — syntax-check every file in `src/`.
- `node --test test/api/users.test.js` — run one test file.

## Layout

- `src/api/` — data layer. Folder rules live in `src/api/CLAUDE.md`.
- `src/components/` — pure view functions that return HTML strings. Path-scoped rules live in `.claude/rules/frontend-components.md`.
- `test/` — mirrors `src/`: `test/api/` and `test/components/`.

## House rules

- Use ESM only: `import` and `export`, and relative imports include the `.js` extension.
- Use named exports. Two-space indentation, double quotes, semicolons.
- Do not add dependencies; this repo is deliberately zero-dependency.
- Keep functions small and pure when possible.
- Never commit secrets, tokens or `.env` files.

## Testing

- Every behaviour change needs a test in the matching `test/` folder.
- Run `npm test` and `npm run check` before saying the work is done.
- Never weaken or delete a test just to make it pass; fix the code or explain why the old expectation was wrong.

## Working agreements

- Read the nearest `CLAUDE.md` and any matching `.claude/rules/` file before editing.
- Ask before deleting files or changing an exported function's signature.
- Review pending changes with `/review-diff` before committing.
