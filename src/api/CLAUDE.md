# API folder instructions

These rules apply to every file under `src/api/`, on top of the root `CLAUDE.md`.

- This is the data and business layer. Never import from `src/components/` and never touch HTML.
- Validate untrusted input before using it: names are trimmed, non-empty strings (80 characters max); emails are trimmed, lowercased and must match the email pattern in `users.js`.
- Success responses use the shape `{ data }`. List responses add `meta`. Do not return bare values.
- Throw `ApiError` with a stable `code`, a short `message` and an HTTP `status`:
  - `VALIDATION_ERROR` (400) for bad input
  - `USER_NOT_FOUND` (404) for an unknown id
  - `EMAIL_TAKEN` (409) for a duplicate email
  Never throw plain strings or raw `Error` objects for expected failures.
- Never expose stored objects by reference: copy on the way in and on the way out.
- Keep storage in memory inside `createUserService`. Do not add a database or a dependency without agreement.
- Add or update tests in `test/api/` for every behaviour change.
