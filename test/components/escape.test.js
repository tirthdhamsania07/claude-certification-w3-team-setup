import test from "node:test";
import assert from "node:assert/strict";
import { escapeHtml } from "../../src/components/escape.js";

test("escapeHtml escapes the five HTML-sensitive characters", () => {
  assert.equal(
    escapeHtml(`<a href="x" title='y'>&</a>`),
    "&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;",
  );
});

test("escapeHtml turns non-string values into strings", () => {
  assert.equal(escapeHtml(42), "42");
});
