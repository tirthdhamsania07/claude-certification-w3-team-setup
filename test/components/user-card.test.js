import test from "node:test";
import assert from "node:assert/strict";
import { renderUserCard } from "../../src/components/UserCard.js";

test("renderUserCard renders the name, email and a button", () => {
  const html = renderUserCard({ user: { name: "Asha Rao", email: "asha@example.com" } });

  assert.match(html, /<article class="user-card">/);
  assert.match(html, /Asha Rao/);
  assert.match(html, /asha@example\.com/);
  assert.match(
    html,
    /<button type="button" class="btn btn--primary">View profile<\/button>/,
  );
});

test("renderUserCard escapes user-controlled fields", () => {
  const html = renderUserCard({
    user: { name: "<script>alert(1)</script>", email: `"onmouseover="alert(1)` },
    actionLabel: "<b>Open</b>",
  });

  assert.ok(!html.includes("<script>"));
  assert.ok(!html.includes("<b>"));
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /&lt;b&gt;Open&lt;\/b&gt;/);
});

test("renderUserCard falls back for a missing name and rejects a missing user", () => {
  const html = renderUserCard({ user: { email: "noname@example.com" } });

  assert.match(html, /Unnamed user/);
  assert.throws(() => renderUserCard(), TypeError);
  assert.throws(() => renderUserCard({ user: null }), TypeError);
});
