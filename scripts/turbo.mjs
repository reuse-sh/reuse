import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const api = "https://api.vercel.com";
const team = "nk-crew";
const args = process.argv.slice(2);
const env = { ...process.env };
env.REUSE_TURBO_PLATFORM = `${process.platform}-${process.arch}-${process.version}`;

async function requestJson(url, options) {
  const host = new URL(url).hostname;
  const response = await fetch(url, {
    ...options,
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) {
    throw new Error(`${host} returned HTTP ${response.status}`);
  }
  try {
    return await response.json();
  } catch {
    throw new Error(`${host} did not return JSON`);
  }
}

async function exchangeToken(subjectToken) {
  const result = await requestJson(`${api}/login/oauth/token`, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:token-exchange",
      client_id: "cl_kyUx2zVvA4MGptBohkmtYHJly2XltXzD",
      team_id_or_slug: team,
      subject_token: subjectToken,
      subject_token_type: "urn:ietf:params:oauth:token-type:id_token",
      requested_token_type: "urn:ietf:params:oauth:token-type:access_token",
    }),
  });
  if (!result.access_token)
    throw new Error("Vercel did not return a cache token");
  return result.access_token;
}

async function githubIdentity() {
  const url = env.ACTIONS_ID_TOKEN_REQUEST_URL;
  const token = env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  if (!url || !token) throw new Error("GitHub OIDC needs id-token: write");
  const result = await requestJson(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!result.value) throw new Error("GitHub did not issue an identity token");
  return result.value;
}

function orbIdentity() {
  const token = spawnSync(
    "amp",
    [
      "orb",
      "id-token",
      "--audience",
      `https://vercel.com/${team}`,
      "--subject-scope",
      "workspace",
      "--ttl-seconds",
      "120",
    ],
    { encoding: "utf8", timeout: 5000 },
  );
  if (token.status !== 0 || !token.stdout.trim()) {
    throw new Error("Amp did not issue an orb identity token");
  }
  return token.stdout.trim();
}

const github = env.REUSE_TURBO_OIDC === "github";
const orb = Boolean(env.AMP_ORB);
// Turbo's explicit cache flags can supersede the environment, and --api can redirect the token.
const customCache =
  env.TURBO_CACHE !== undefined ||
  env.TURBO_FORCE !== undefined ||
  env.TURBO_REMOTE_ONLY !== undefined ||
  args.some((arg) =>
    /^--(api|cache|env-mode|force|no-cache|remote-cache-read-only|remote-only|team|token)(=|$)/.test(
      arg,
    ),
  );

if (github || (orb && !customCache)) {
  delete env.TURBO_TOKEN;
  try {
    env.TURBO_TOKEN = await exchangeToken(
      github ? await githubIdentity() : orbIdentity(),
    );
    env.TURBO_API = api;
    env.TURBO_TEAM = team;
    delete env.TURBO_TEAMID;
    env.TURBO_CACHE = github ? "local:rw,remote:rw" : "local:rw,remote:r";
    env.TURBO_ENV_MODE = "strict";
  } catch (error) {
    if (github) throw error;
    console.warn(
      `Vercel Remote Cache unavailable (${error.message}); using local cache.`,
    );
    env.TURBO_CACHE = "local:rw";
  }
}

const turbo = createRequire(import.meta.url).resolve("turbo/bin/turbo");
const argv = [process.execPath, turbo, ...args];
if (process.platform !== "win32") process.execve(process.execPath, argv, env);
const child = spawnSync(process.execPath, argv.slice(1), {
  env,
  stdio: "inherit",
});
process.exitCode = child.status ?? 1;
