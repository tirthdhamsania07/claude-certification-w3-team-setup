// InstructionsLoaded hook logger used by scripts/verify.mjs.
// Appends one JSON line per loaded CLAUDE.md / .claude/rules file.
// Paths are stored relative to W3_LOG_ROOT so the evidence has no machine-specific paths.
import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, relative, sep } from "node:path";

const logTarget = process.env.W3_INSTRUCTIONS_LOG;
if (!logTarget) {
  process.exit(0);
}

let input = "";
process.stdin.setEncoding("utf8");
for await (const chunk of process.stdin) {
  input += chunk;
}

let event;
try {
  event = JSON.parse(input);
} catch {
  process.exit(0);
}

const root = process.env.W3_LOG_ROOT ?? process.cwd();

function toRepoPath(filePath) {
  if (typeof filePath !== "string" || filePath === "") {
    return null;
  }
  const rel = relative(root, filePath);
  if (rel === "" || rel.startsWith("..") || /^[A-Za-z]:/.test(rel)) {
    return "(outside repo)";
  }
  return rel.split(sep).join("/");
}

const record = {
  at: new Date().toISOString(),
  probe: process.env.W3_LOG_PROBE ?? "unknown",
  session_id: event.session_id ?? null,
  memory_type: event.memory_type ?? null,
  load_reason: event.load_reason ?? null,
  globs: Array.isArray(event.globs) ? event.globs : [],
  file_path: toRepoPath(event.file_path),
  trigger_file_path: toRepoPath(event.trigger_file_path),
};

mkdirSync(dirname(logTarget), { recursive: true });
appendFileSync(logTarget, `${JSON.stringify(record)}\n`, "utf8");
