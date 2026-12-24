// Runs one shard of the browser tests in CI: node scripts/browser-shard.mjs webkit 1/5
// Playwright's own --shard hands out runs of neighbouring tests, so one shard gets the slow files.
// Every Nth test spreads each file over the shards instead.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Workers fit a runner with 4 CPUs. Chromium and Firefox tests mostly wait. WebKit paints on the
// CPU, and two at once drop the frames that the motion tests read.
const suites = {
  chromium: { projects: /^(packages|chromium-.+)$/, workers: 4 },
  firefox: { projects: /^firefox-.+$/, workers: 4 },
  webkit: { projects: /^webkit(-.+)?$/, workers: 1 },
  site: { projects: /^site$/, workers: 2 },
};

const [name, shard] = process.argv.slice(2);
const [index, total] = shard.split("/").map(Number);
const cli = createRequire(import.meta.url).resolve("@playwright/test/cli");
const env = { ...process.env };
if (name !== "site") env.REUSE_NO_SITE = "1";

function playwright(args, stdio) {
  return spawnSync(process.execPath, [cli, "test", ...args], {
    encoding: "utf8",
    env,
    stdio,
  });
}

function list(...args) {
  const { status, stdout } = playwright(
    ["--list", "--reporter=list", ...args],
    ["ignore", "pipe", "inherit"],
  );
  if (status !== 0) throw new Error("Playwright could not list the tests.");
  return stdout.split("\n").filter((line) => line.startsWith("  ["));
}

function suiteOf(test) {
  const project = test.slice(3, test.indexOf("]"));
  const suite = Object.keys(suites).find((key) =>
    suites[key].projects.test(project),
  );
  if (!suite) throw new Error(`No CI suite runs the project ${project}.`);
  return suite;
}

const directory = mkdtempSync(join(tmpdir(), "reuse-shard-"));
const file = join(directory, "tests.txt");
try {
  const tests = list("--grep-invert=@timing")
    .filter((test) => suiteOf(test) === name)
    .filter((_, position) => position % total === index - 1);
  writeFileSync(file, tests.join("\n"));
  // Playwright skips a line it cannot match, so a lost test would go unnoticed.
  const found = list(`--test-list=${file}`).length;
  if (tests.length === 0 || found !== tests.length)
    throw new Error(`Playwright found ${found} of ${tests.length} tests.`);
  const { status } = playwright(
    [`--test-list=${file}`, `--workers=${suites[name].workers}`],
    "inherit",
  );
  process.exitCode = status ?? 1;
} finally {
  rmSync(directory, { recursive: true });
}
