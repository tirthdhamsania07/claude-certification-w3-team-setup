---
description: Review pending git changes for bugs, rule violations, missing tests and security issues. Read-only.
argument-hint: "[optional paths or diff flags, e.g. src/api or --staged]"
disable-model-invocation: true
allowed-tools: Read Grep Glob Bash(git status *) Bash(git diff *) Bash(git log *) Bash(npm test *) Bash(npm run check *)
disallowed-tools: Edit Write NotebookEdit
---

# Review pending changes

You are reviewing code, not changing it. Do not edit, create or delete files.

## Arguments

$ARGUMENTS

## 1. Collect the change

- Run `git status --short` to see modified, staged and untracked files.
- If the arguments above are blank, run `git diff HEAD` (staged and unstaged changes compared with the last commit).
- If `--staged` was passed, run `git diff --staged` instead.
- Otherwise treat the arguments as paths and run `git diff HEAD -- <arguments>`.
- Untracked files do not appear in `git diff`; read each untracked file in full.
- If there are no pending changes at all, reply exactly `No pending changes to review.` and stop.

## 2. Read the code and apply the rules

- Read every changed file in full, plus the tests that cover it.
- Apply every instruction that covers a changed file: the root `CLAUDE.md`, `src/api/CLAUDE.md` for files under `src/api/`, and `.claude/rules/frontend-components.md` for files under `src/components/`. The folder and path rules load into context automatically when you read a matching file.
- Run `npm test` and `npm run check`. Treat any failing test or syntax error as a blocking finding.

## 3. Check, in this order

1. Correctness: wrong logic, broken edge cases, invalid input handling.
2. Rule violations: root `CLAUDE.md`, `src/api/CLAUDE.md`, `.claude/rules/frontend-components.md`.
3. Security: unescaped HTML, secrets, injection.
4. Missing or weak tests for the changed behaviour.
5. Maintainability only when it will actually cost the team.

## 4. Report

- Group findings by severity: **Blocking**, **Should fix**, **Nit**.
- For each finding give `path:line — problem — suggested fix`, and name the rule file when the finding comes from a rule.
- List the files and rules you checked. Do not invent issues; an empty group is fine.
- End with one line: `Verdict: approve` or `Verdict: request changes`.
