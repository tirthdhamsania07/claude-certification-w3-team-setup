import { escapeHtml } from "./escape.js";

const BUTTON_VARIANTS = new Set(["primary", "secondary", "danger"]);

export function renderButton({ label, variant = "primary", disabled = false } = {}) {
  if (typeof label !== "string" || label.trim() === "") {
    throw new TypeError("label must be a non-empty string");
  }
  if (!BUTTON_VARIANTS.has(variant)) {
    throw new TypeError(`unsupported variant: ${variant}`);
  }
  if (typeof disabled !== "boolean") {
    throw new TypeError("disabled must be a boolean");
  }

  const state = disabled ? " disabled" : "";
  return `<button type="button" class="btn btn--${variant}"${state}>${escapeHtml(label)}</button>`;
}
