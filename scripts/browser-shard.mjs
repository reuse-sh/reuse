// Runs one shard of the browser tests: node scripts/browser-shard.mjs 1/4 "webkit*" --workers=1
// Playwright's own --shard hands out runs of neighbouring tests, so one shard gets all the slow
// files. Every Nth test spreads each file over the shards instead.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [shard, ...args] = process.argv.slice(2);
const [index, total] = shard.split("/").map(Number);
const projects = args.filter((arg) => !arg.startsWith("--"));
const options = args.filter((arg) => arg.startsWith("--"));
const cli = createRequire(import.meta.url).resolve("@playwright/test/cli");
const env = { ...process.env };
if (!projects.includes("site")) env.REUSE_NO_SITE = "1";

function playwright(argv, stdio) {
  return spawnSync(process.execPath, [cli, "test", ...argv], {
    encoding: "utf8",
    env,
    stdio,
  });
}

function list(argv) {
  const { status, stdout } = playwright(
    ["--list", "--reporter=list", ...argv],
    ["ignore", "pipe", "inherit"],
  );
  if (status !== 0) process.exit(status ?? 1);
  return stdout.split("\n").filter((line) => line.startsWith("  ["));
}

const directory = mkdtempSync(join(tmpdir(), "reuse-shard-"));
const file = join(directory, "tests.txt");
try {
  const tests = list([
    "--grep-invert=@timing",
    ...projects.map((name) => `--project=${name}`),
  ]).filter((_, position) => position % total === index - 1);
  writeFileSync(file, tests.join("\n"));
  // Playwright skips a line it cannot match, so a lost test would go unnoticed.
  const found = list([`--test-list=${file}`]).length;
  if (tests.length === 0 || found !== tests.length)
    throw new Error(`Playwright found ${found} of ${tests.length} tests.`);
  process.exitCode =
    playwright([`--test-list=${file}`, ...options], "inherit").status ?? 1;
} finally {
  rmSync(directory, { recursive: true });
}
