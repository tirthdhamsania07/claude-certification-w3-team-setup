import test from "node:test";
import assert from "node:assert/strict";
import { renderButton } from "../../src/components/Button.js";

test("renderButton renders a primary button by default", () => {
  assert.equal(
    renderButton({ label: "Save" }),
    `<button type="button" class="btn btn--primary">Save</button>`,
  );
});

test("renderButton supports secondary and danger variants", () => {
  assert.match(renderButton({ label: "Cancel", variant: "secondary" }), /class="btn btn--secondary"/);
  assert.match(renderButton({ label: "Delete", variant: "danger" }), /class="btn btn--danger"/);
});

test("renderButton marks disabled buttons", () => {
  assert.equal(
    renderButton({ label: "Saving", disabled: true }),
    `<button type="button" class="btn btn--primary" disabled>Saving</button>`,
  );
});

test("renderButton escapes HTML in the label", () => {
  const html = renderButton({ label: `<img src=x onerror="alert(1)">` });

  assert.equal(
    html,
    `<button type="button" class="btn btn--primary">&lt;img src=x onerror=&quot;alert(1)&quot;&gt;</button>`,
  );
  assert.ok(!html.includes("<img"));
});

test("renderButton rejects empty labels, unknown variants and non-boolean disabled", () => {
  assert.throws(() => renderButton({ label: "   " }), TypeError);
  assert.throws(() => renderButton({}), TypeError);
  assert.throws(() => renderButton({ label: "Save", variant: "ghost" }), TypeError);
  assert.throws(() => renderButton({ label: "Save", disabled: "yes" }), TypeError);
});
