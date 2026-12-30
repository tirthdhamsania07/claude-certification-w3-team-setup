---
paths:
  - "src/components/**/*.js"
---

# Frontend component rules

Applies to every `.js` file under `src/components/` when Claude works with it.

- Components are pure view functions: named exports that take one props object and return an HTML string.
- Escape every dynamic value with `escapeHtml` from `./escape.js` before it goes into HTML. Never interpolate raw props or user data.
- No data fetching and no business rules: never import from `src/api/`, never call `fetch`, never touch `document` or `window`.
- Props are read-only values; do not mutate them.
- `Button` variants are limited to `primary`, `secondary` and `danger`. Do not invent CSS classes or add a styling framework without agreement.
- Update or add tests in `test/components/` whenever markup or escaping changes.
