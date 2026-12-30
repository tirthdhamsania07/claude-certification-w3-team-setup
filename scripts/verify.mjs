// Reproducible verification for the team Claude Code setup.
//
// Runs fresh headless Claude Code sessions against a throwaway git worktree of HEAD and
// records which instruction files load, when and why (InstructionsLoaded hook).
// Usage: node scripts/verify.mjs   (needs a clean working tree and a logged-in `claude` CLI)
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const evidenceDir = path.join(repoRoot, "evidence");
const rawDir = path.join(evidenceDir, "raw");
const logPath = path.join(evidenceDir, "instructions-loaded.jsonl");
const patchPath = path.join(evidenceDir, "fixtures", "review-sample.patch");
const logScript = path.join(repoRoot, "scripts", "log-instructions.mjs");
const FRONTEND_RULE = ".claude/rules/frontend-components.md";
const API_CLAUDE = "src/api/CLAUDE.md";
const ROOT_CLAUDE = "CLAUDE.md";

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    timeout: options.timeout ?? 120000,
    cwd: options.cwd ?? repoRoot,
    env: options.env ?? process.env,
    shell: options.shell ?? false,
    maxBuffer: 30 * 1024 * 1024,
  });
  return {
    status: result.status,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
    error: result.error,
  };
}

function mustGit(args, cwd = repoRoot) {
  const result = run("git", args, { cwd });
  if (result.status !== 0) {
    throw new Error(`git ${args.join(" ")} failed:\n${result.stderr || result.stdout}`);
  }
  return result.stdout;
}

function findClaude() {
  if (process.env.W3_CLAUDE_BIN) {
    return process.env.W3_CLAUDE_BIN;
  }
  if (process.platform === "win32") {
    const where = run("where.exe", ["claude"]);
    const first = where.stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find(Boolean);
    if (first) {
      return first;
    }
  }
  return "claude";
}

const toPosix = (value) => value.replaceAll("\\", "/");

// ---------------------------------------------------------------------------
// Preconditions
// ---------------------------------------------------------------------------
const statusBefore = mustGit(["status", "--porcelain"]);
if (statusBefore.trim() !== "") {
  console.error("verify: working tree is not clean. Commit or stash changes first.\n" + statusBefore);
  process.exit(1);
}
if (!existsSync(patchPath)) {
  console.error(`verify: fixture not found at ${path.relative(repoRoot, patchPath)}`);
  process.exit(1);
}

const claudeBin = findClaude();
const claudeVersion = run(claudeBin, ["--version"]).stdout.trim();
const nodeVersion = process.version;
console.log(`repo:   ${repoRoot}`);
console.log(`claude: ${claudeBin} (${claudeVersion})`);
console.log(`node:   ${nodeVersion}\n`);

rmSync(logPath, { force: true });
rmSync(rawDir, { recursive: true, force: true });
mkdirSync(rawDir, { recursive: true });

// ---------------------------------------------------------------------------
// Throwaway worktree + InstructionsLoaded hook settings
// ---------------------------------------------------------------------------
const tmpBase = mkdtempSync(path.join(os.tmpdir(), "w3-verify-"));
const worktree = path.join(tmpBase, "wt");
const settingsPath = path.join(tmpBase, "verify-settings.json");
const hookCommand = `"${toPosix(process.execPath)}" "${toPosix(logScript)}"`;
writeFileSync(
  settingsPath,
  JSON.stringify(
    {
      hooks: {
        InstructionsLoaded: [
          {
            matcher: "session_start|nested_traversal|path_glob_match|include|compact",
            hooks: [{ type: "command", command: hookCommand }],
          },
        ],
      },
    },
    null,
    2,
  ),
  "utf8",
);

const results = [];

function runClaude(probeId, prompt, extraArgs, cwd = worktree) {
  const env = {
    ...process.env,
    W3_INSTRUCTIONS_LOG: logPath,
    W3_LOG_ROOT: cwd,
    W3_LOG_PROBE: probeId,
  };
  const args = ["-p", prompt, "--output-format", "json", "--settings", settingsPath, ...extraArgs];
  const startedAt = Date.now();
  const outcome = run(claudeBin, args, { cwd, env, timeout: 300000 });
  const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);

  writeFileSync(path.join(rawDir, `${probeId}.json`), outcome.stdout, "utf8");
  if (outcome.stderr.trim() !== "") {
    writeFileSync(path.join(rawDir, `${probeId}.stderr.txt`), outcome.stderr, "utf8");
  }

  let parsed = null;
  try {
    parsed = JSON.parse(outcome.stdout);
  } catch {
    parsed = null;
  }
  const text = typeof parsed?.result === "string" ? parsed.result : "";
  console.log(`[${probeId}] exit=${outcome.status} time=${seconds}s session=${parsed?.session_id ?? "?"}`);
  if (text.trim() !== "") {
    console.log(text.trim().split(/\r?\n/).map((line) => `  | ${line}`).join("\n"));
  } else if (outcome.stdout.trim() !== "" || outcome.stderr.trim() !== "") {
    console.log((outcome.stdout + "\n" + outcome.stderr).trim().slice(0, 1500));
  }
  console.log("");

  const entry = {
    probe: probeId,
    exit: outcome.status,
    seconds: Number(seconds),
    session_id: parsed?.session_id ?? null,
    model: Object.keys(parsed?.modelUsage ?? {}).join(", "),
    result: text,
  };
  results.push(entry);
  return entry;
}

try {
  mustGit(["worktree", "add", "--detach", worktree, "HEAD"]);

  // P1: startup baseline - only root CLAUDE.md should load, and no tools are available.
  runClaude(
    "01-startup-baseline",
    "Answer only from your startup context; do not call any tools. List (a) the exact commands to test and syntax-check this project, (b) the minimum Node version, and (c) which files hold rules for src/api and src/components.",
    ["--tools", ""],
  );

  // P2: subfolder CLAUDE.md loads on demand when a file in src/api is read.
  // The prompt allows reading only the trigger file, so the instruction can only come from lazy loading.
  runClaude(
    "02-subfolder-api",
    "Read only src/api/users.js; do not open CLAUDE.md, any rule file or any other file. Then list the folder-specific rules that are already in your context for files in src/api. Do not edit anything.",
    ["--allowedTools", "Read Grep Glob"],
  );

  // P3: path-scoped rule loads on demand when a matching component file is read.
  // The prompt allows reading only the trigger file, so the rule can only come from lazy loading.
  runClaude(
    "03-path-rule-components",
    "Read only src/components/Button.js; do not open CLAUDE.md, any rule file or any other file. Then report which rule file applies to it, why, and the main constraints from that rule that are already in your context. Do not edit anything.",
    ["--allowedTools", "Read Grep Glob"],
  );

  // P4: custom slash command on a seeded buggy diff.
  mustGit(["apply", patchPath], worktree);
  const seededDiff = mustGit(["diff"], worktree);
  const seededStatus = mustGit(["status", "--porcelain"], worktree);
  writeFileSync(path.join(rawDir, "04-review-diff-seeded.patch"), seededDiff, "utf8");
  const reviewDirty = runClaude("04-review-diff-seeded", "/review-diff", []);
  const statusAfterReview = mustGit(["status", "--porcelain"], worktree);
  const diffAfterReview = mustGit(["diff"], worktree);
  reviewDirty.worktreeUnchanged = statusAfterReview === seededStatus && diffAfterReview === seededDiff;

  // P5: custom slash command on a clean tree.
  mustGit(["checkout", "--", "."], worktree);
  if (mustGit(["status", "--porcelain"], worktree).trim() !== "") {
    throw new Error("worktree was not clean after reverting the seeded patch");
  }
  runClaude("05-review-diff-clean", "/review-diff", []);
} finally {
  try {
    mustGit(["worktree", "remove", "--force", worktree]);
  } catch (error) {
    console.error(String(error));
  }
  rmSync(tmpBase, { recursive: true, force: true });
  mustGit(["worktree", "prune"]);
}

// ---------------------------------------------------------------------------
// Unit tests in the real repo
// ---------------------------------------------------------------------------
const npmTest = run("npm test", [], { shell: true, timeout: 120000 });
writeFileSync(path.join(rawDir, "npm-test.txt"), npmTest.stdout + npmTest.stderr, "utf8");
const npmCheck = run("npm run check", [], { shell: true, timeout: 120000 });
writeFileSync(path.join(rawDir, "npm-check.txt"), npmCheck.stdout + npmCheck.stderr, "utf8");
console.log(`[npm test] exit=${npmTest.status}`);
console.log(`[npm run check] exit=${npmCheck.status}\n`);

// ---------------------------------------------------------------------------
// Evaluate the hook log
// ---------------------------------------------------------------------------
const records = existsSync(logPath)
  ? readFileSync(logPath, "utf8")
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => JSON.parse(line))
  : [];

const byProbe = new Map();
for (const record of records) {
  if (!byProbe.has(record.probe)) {
    byProbe.set(record.probe, []);
  }
  byProbe.get(record.probe).push(record);
}
const loaded = (probe) => byProbe.get(probe) ?? [];

const checks = [];
function check(probe, label, ok) {
  checks.push({ probe, label, ok: Boolean(ok) });
}

const resultOf = (probe) => results.find((entry) => entry.probe === probe);

// P1
{
  const rows = loaded("01-startup-baseline");
  check("01-startup-baseline", "root CLAUDE.md loaded at session start", rows.some((r) => r.file_path === ROOT_CLAUDE && r.load_reason === "session_start"));
  check("01-startup-baseline", "no lazy files loaded", rows.every((r) => r.file_path === ROOT_CLAUDE));
  check("01-startup-baseline", "session exited cleanly", resultOf("01-startup-baseline")?.exit === 0);
}
// P2
{
  const rows = loaded("02-subfolder-api");
  check("02-subfolder-api", "root CLAUDE.md loaded at session start", rows.some((r) => r.file_path === ROOT_CLAUDE && r.load_reason === "session_start"));
  check("02-subfolder-api", "src/api/CLAUDE.md loaded by nested_traversal", rows.some((r) => r.file_path === API_CLAUDE && r.load_reason === "nested_traversal"));
  check("02-subfolder-api", "src/api/CLAUDE.md triggered by src/api/users.js", rows.some((r) => r.file_path === API_CLAUDE && r.trigger_file_path === "src/api/users.js"));
  check("02-subfolder-api", "frontend rule NOT loaded", !rows.some((r) => r.file_path === FRONTEND_RULE));
  check("02-subfolder-api", "session exited cleanly", resultOf("02-subfolder-api")?.exit === 0);
}
// P3
{
  const rows = loaded("03-path-rule-components");
  const rule = rows.find((r) => r.file_path === FRONTEND_RULE && r.load_reason === "path_glob_match");
  check("03-path-rule-components", "root CLAUDE.md loaded at session start", rows.some((r) => r.file_path === ROOT_CLAUDE && r.load_reason === "session_start"));
  check("03-path-rule-components", "frontend rule loaded by path_glob_match", Boolean(rule));
  check("03-path-rule-components", "globs contain src/components/**/*.js", Boolean(rule?.globs.includes("src/components/**/*.js")));
  check("03-path-rule-components", "frontend rule triggered by src/components/Button.js", rule?.trigger_file_path === "src/components/Button.js");
  check("03-path-rule-components", "src/api/CLAUDE.md NOT loaded", !rows.some((r) => r.file_path === API_CLAUDE));
  check("03-path-rule-components", "session exited cleanly", resultOf("03-path-rule-components")?.exit === 0);
}
// P4
{
  const rows = loaded("04-review-diff-seeded");
  const review = resultOf("04-review-diff-seeded");
  check("04-review-diff-seeded", "root CLAUDE.md loaded at session start", rows.some((r) => r.file_path === ROOT_CLAUDE && r.load_reason === "session_start"));
  check("04-review-diff-seeded", "frontend rule loaded by path_glob_match", rows.some((r) => r.file_path === FRONTEND_RULE && r.load_reason === "path_glob_match"));
  check("04-review-diff-seeded", "src/api/CLAUDE.md loaded by nested_traversal", rows.some((r) => r.file_path === API_CLAUDE && r.load_reason === "nested_traversal"));
  check("04-review-diff-seeded", "review command did not modify the worktree", review?.worktreeUnchanged === true);
  check("04-review-diff-seeded", "session exited cleanly with a result", review?.exit === 0 && review.result.trim() !== "");
}
// P5
{
  const rows = loaded("05-review-diff-clean");
  const review = resultOf("05-review-diff-clean");
  check("05-review-diff-clean", "root CLAUDE.md loaded at session start", rows.some((r) => r.file_path === ROOT_CLAUDE && r.load_reason === "session_start"));
  check("05-review-diff-clean", "no lazy files loaded", rows.every((r) => r.file_path === ROOT_CLAUDE));
  check("05-review-diff-clean", "reply says no pending changes", review?.result.includes("No pending changes to review") === true);
  check("05-review-diff-clean", "session exited cleanly", review?.exit === 0);
}
// P6
check("tests", "npm test exited 0", npmTest.status === 0);
check("tests", "npm run check exited 0", npmCheck.status === 0);

const failed = checks.filter((entry) => !entry.ok);

writeFileSync(
  path.join(evidenceDir, "summary.json"),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      claudeVersion,
      nodeVersion,
      probes: results.map(({ probe, exit, seconds, session_id, model }) => ({
        probe,
        exit,
        seconds,
        session_id,
        model,
      })),
      checks,
      failed: failed.length,
    },
    null,
    2,
  ) + "\n",
  "utf8",
);

console.log("Files loaded per probe (from InstructionsLoaded hook):");
for (const probe of [
  "01-startup-baseline",
  "02-subfolder-api",
  "03-path-rule-components",
  "04-review-diff-seeded",
  "05-review-diff-clean",
]) {
  const rows = loaded(probe);
  const summary = rows.length === 0
    ? "(no hook records)"
    : rows
        .map((r) => {
          let text = `${r.file_path} [${r.load_reason}${r.globs.length ? `: ${r.globs.join(", ")}` : ""}]`;
          if (r.trigger_file_path) {
            text += ` <- ${r.trigger_file_path}`;
          }
          return text;
        })
        .join("; ");
  console.log(`  ${probe}: ${summary}`);
}
console.log("\nChecks:");
for (const entry of checks) {
  console.log(`  ${entry.ok ? "PASS" : "FAIL"}  ${entry.probe} - ${entry.label}`);
}
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed.`);

if (failed.length > 0) {
  process.exitCode = 1;
}
