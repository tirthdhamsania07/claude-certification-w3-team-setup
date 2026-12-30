import { escapeHtml } from "./escape.js";
import { renderButton } from "./Button.js";

export function renderUserCard({ user, actionLabel = "View profile" } = {}) {
  if (user === null || typeof user !== "object") {
    throw new TypeError("user prop must be an object");
  }

  const name =
    typeof user.name === "string" && user.name.trim() !== "" ? user.name : "Unnamed user";
  const email = typeof user.email === "string" ? user.email : "";

  return (
    `<article class="user-card">` +
    `<h2 class="user-card__name">${escapeHtml(name)}</h2>` +
    `<p class="user-card__email">${escapeHtml(email)}</p>` +
    `${renderButton({ label: actionLabel })}` +
    `</article>`
  );
}
