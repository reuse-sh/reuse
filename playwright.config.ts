import { readFileSync } from "node:fs";
import { createServer } from "node:net";
import { availableParallelism } from "node:os";
import { defineConfig, devices } from "@playwright/test";

// Playwright sizes its workers by the machine's cores, but a container's CPU quota can be far
// lower (an Amp orb sees 18 cores and may use 4). Browsers crowded onto too few CPUs draw a
// frame every 200ms, and tests that sample frames miss what they watch.
function cpus() {
  const cores = availableParallelism();
  try {
    const [quota, period] = readFileSync("/sys/fs/cgroup/cpu.max", "utf8")
      .trim()
      .split(" ");
    if (quota !== "max")
      return Math.max(1, Math.min(cores, Math.floor(+quota / +period)));
  } catch {}
  return cores;
}

function freePort(): Promise<string> {
  return new Promise((resolve, reject) => {
    const server = createServer().listen(0, "127.0.0.1", () => {
      const { port } = server.address() as { port: number };
      server.close(() => resolve(String(port)));
    });
    server.on("error", reject);
  });
}

process.env.REUSE_TEST_PORT ??= await freePort();
const site = `http://127.0.0.1:${process.env.REUSE_TEST_PORT}`;
// Without a GPU, WebKit's OpenGL painting runs in software and drops frames. Its CPU painting is
// steadier.
process.env.WEBKIT_SKIA_ENABLE_CPU_RENDERING = "1";
// Chromium and Firefox tests mostly wait, so each CPU takes one. WebKit paints on the CPU: beside
// another desktop page it drops the frames that the motion tests read.
const workers = cpus();
const half = Math.max(1, Math.floor(workers / 2));
const quarter = Math.max(1, Math.floor(workers / 4));
const phone = { width: 390, height: 844 };
const laptop = { width: 1440, height: 900 };

export default defineConfig({
  fullyParallel: true,
  workers,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? "github" : "list",
  use: { ...devices["Desktop Chrome"], viewport: { width: 1000, height: 700 } },
  projects: [
    {
      name: "packages",
      testDir: "tests/browser",
      grepInvert: /@touch|@desktop/,
    },
    {
      // Native grid lanes ship in WebKit only, so the gallery is also checked there.
      name: "webkit",
      workers: half,
      testDir: "tests/browser",
      testMatch: "gallery.spec.ts",
      grepInvert: /@touch|@desktop/,
      use: {
        ...devices["Desktop Safari"],
        viewport: { width: 1000, height: 700 },
      },
    },
    {
      name: "chromium-touch",
      testDir: "tests/browser",
      grep: /@touch/,
      use: { ...devices["Pixel 7"], viewport: phone, screen: phone },
    },
    {
      name: "webkit-touch",
      workers: half,
      testDir: "tests/browser",
      grep: /@touch/,
      use: { ...devices["iPhone 13"], viewport: phone, screen: phone },
    },
    {
      name: "chromium-desktop",
      testDir: "tests/browser",
      grep: /@desktop/,
      use: { ...devices["Desktop Chrome"], viewport: laptop },
    },
    {
      name: "webkit-desktop",
      workers: quarter,
      testDir: "tests/browser",
      grep: /@desktop/,
      use: { ...devices["Desktop Safari"], viewport: laptop },
    },
    {
      name: "firefox-desktop",
      testDir: "tests/browser",
      grep: /@desktop/,
      use: { ...devices["Desktop Firefox"], viewport: laptop },
    },
    {
      name: "site",
      workers: half,
      testDir: "tests/site",
      use: { baseURL: site },
    },
  ],
  webServer: process.env.REUSE_NO_SITE
    ? undefined
    : {
        command: "pnpm --filter @reuse-sh/site start",
        url: site,
        env: { REUSE_PORT: process.env.REUSE_TEST_PORT },
      },
});
