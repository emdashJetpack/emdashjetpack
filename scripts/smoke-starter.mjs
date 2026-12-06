import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const scratch = mkdtempSync(join(tmpdir(), "jetpack-starter-smoke-"));
const archive = join(scratch, "starter.tar.gz");
const site = join(scratch, "emdashjetpack-starter");
const leadEmail = "lead@example.test";
const subscriberEmail = "reader@example.test";
const newsletterPath = "/_emdash/api/plugins/emdashjetpack-newsletter";
let server;
let log = "";

async function availablePort() {
  const probe = createServer();
  probe.listen(0, "127.0.0.1");
  await once(probe, "listening");
  const { port } = probe.address();
  await new Promise((resolve, reject) =>
    probe.close((error) => (error ? reject(error) : resolve())),
  );
  return port;
}

async function waitFor(condition, description, timeoutMs = 45_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (server?.exitCode !== null || server.signalCode) throw new Error("Starter server exited");
    const result = await condition();
    if (result) return result;
    await delay(250);
  }
  throw new Error(`Timed out waiting for ${description}`);
}

async function request(origin, path, options = {}) {
  const url = new URL(path, origin);
  assert.equal(url.origin, origin);
  const headers = new Headers(options.headers);
  // The local dev server can close idle sockets while Wrangler reads the database.
  headers.set("Connection", "close");
  try {
    return await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(60_000),
      ...options,
      headers,
    });
  } catch (error) {
    throw new Error(`${options.method ?? "GET"} ${url.pathname} failed`, { cause: error });
  }
}

async function postJson(origin, path, data) {
  const response = await request(origin, path, {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const body = await response.json();
  assert.equal(
    response.status,
    200,
    `${path} returned HTTP ${response.status} (${body.error?.code ?? "unknown"})`,
  );
  assert.equal(body.success, true, `${path} skipped the EmDash success envelope`);
  return body.data;
}

function localState() {
  const output = execFileSync(
    "pnpm",
    [
      "exec",
      "wrangler",
      "d1",
      "execute",
      "DB",
      "--local",
      "--json",
      "--command",
      `
    SELECT
      (SELECT json_extract(value, '$.views') FROM options
        WHERE name LIKE '%:ana:rollup:%' AND json_extract(value, '$.path') = '/jetpack') AS views,
      (SELECT json_extract(data, '$.stage') FROM _plugin_storage
        WHERE collection = 'contacts' AND json_extract(data, '$.email') = '${leadEmail}') AS stage,
      (SELECT json_extract(data, '$.status') FROM _plugin_storage
        WHERE collection = 'subscribers' AND json_extract(data, '$.email') = '${subscriberEmail}') AS subscription;
  `,
    ],
    { cwd: site, encoding: "utf8", timeout: 30_000 },
  );
  const [
    {
      results: [state],
    },
  ] = JSON.parse(output);
  return state;
}

async function stopServer() {
  if (!server || server.exitCode !== null || server.signalCode) return;
  const closed = once(server, "close");
  server.kill("SIGTERM");
  const timer = setTimeout(() => server.kill("SIGKILL"), 5_000);
  try {
    await closed;
  } finally {
    clearTimeout(timer);
  }
}

try {
  execFileSync(process.execPath, [join(root, "scripts/pack-starter.mjs"), archive], {
    cwd: root,
    stdio: "inherit",
  });
  execFileSync("tar", ["-xzf", archive, "-C", scratch], { stdio: "inherit" });
  execFileSync("pnpm", ["install", "--frozen-lockfile"], { cwd: site, stdio: "inherit" });

  const dependencies = [
    "emdashjetpack",
    "@emdashjetpack/crm",
    "@emdashjetpack/newsletter",
    "@emdashjetpack/memberships",
    "@emdashjetpack/ai",
    "@emdashjetpack/social",
    "@emdashjetpack/astro/integration",
  ];
  const resolved = JSON.parse(
    execFileSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        "console.log(JSON.stringify(process.argv.slice(1).map((name) => import.meta.resolve(name))))",
        ...dependencies,
      ],
      { cwd: site, encoding: "utf8" },
    ),
  );
  const localDirectory = realpathSync(site);
  for (const [index, url] of resolved.entries()) {
    assert.ok(
      realpathSync(fileURLToPath(url)).startsWith(`${localDirectory}/`),
      `${dependencies[index]} resolved outside the generated site`,
    );
  }
  const astroManifest = createRequire(join(site, "package.json")).resolve("astro/package.json");
  const astro = JSON.parse(readFileSync(astroManifest, "utf8")).bin.astro;
  const port = await availablePort();
  const origin = `http://127.0.0.1:${port}`;
  server = spawn(
    process.execPath,
    [
      join(dirname(astroManifest), astro),
      "dev",
      "--ignore-lock",
      "--host",
      "127.0.0.1",
      "--port",
      String(port),
    ],
    {
      cwd: site,
      env: {
        ...process.env,
        ASTRO_DEV_BACKGROUND: "0",
        ASTRO_TELEMETRY_DISABLED: "1",
        WRANGLER_SEND_METRICS: "false",
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  for (const stream of [server.stdout, server.stderr]) {
    stream.setEncoding("utf8").on("data", (chunk) => {
      log = (log + chunk).slice(-40_000);
    });
  }

  await waitFor(
    async () => {
      try {
        const response = await request(origin, "/_emdash/api/health");
        return response.ok;
      } catch (error) {
        if (error.cause instanceof TypeError || error.cause?.name === "TimeoutError") return false;
        throw error;
      }
    },
    "the EmDash health route",
    90_000,
  );

  const setup = await request(origin, "/_emdash/api/setup/dev-bypass?content=0", {
    method: "POST",
    headers: { origin },
  });
  assert.equal(setup.status, 200, "Isolated local starter setup failed");
  const demo = await request(origin, "/jetpack");
  assert.equal(demo.status, 200);
  const page = await demo.text();
  assert.match(page, /\/_emdash\/api\/plugins\/emdashjetpack\/beacon/);
  assert.match(page, /action="\/_emdash\/api\/plugins\/emdashjetpack-crm\/leads"/);
  assert.match(page, /action="\/_emdash\/api\/plugins\/emdashjetpack-newsletter\/subscribe"/);

  assert.deepEqual(
    await postJson(origin, "/_emdash/api/plugins/emdashjetpack/beacon", { path: "/jetpack" }),
    { accepted: true },
  );
  const lead = await postJson(origin, "/_emdash/api/plugins/emdashjetpack-crm/leads", {
    email: leadEmail,
  });
  assert.equal(lead.ok, true);
  assert.equal(lead.created, true);
  assert.deepEqual(
    await postJson(origin, `${newsletterPath}/subscribe`, { email: subscriberEmail }),
    { ok: true, status: "pending" },
  );

  const emailLink = await waitFor(() => {
    for (const [match] of log.matchAll(/https?:\/\/[^\s"'\\<>]+/g)) {
      if (!URL.canParse(match)) continue;
      const url = new URL(match);
      if (
        url.origin === origin &&
        url.pathname === `${newsletterPath}/confirm` &&
        url.searchParams.get("token")
      )
        return url;
    }
  }, "the local confirmation email");
  const visit = await request(origin, emailLink);
  assert.equal(visit.status, 303);
  const formUrl = new URL(visit.headers.get("Location"), origin);
  assert.equal(formUrl.pathname, "/jetpack/newsletter");
  const form = await request(origin, formUrl);
  assert.equal(form.status, 200);
  assert.match(await form.text(), /Confirm subscription/);
  assert.deepEqual(localState(), { views: 1, stage: "lead", subscription: "pending" });

  const confirmation = await request(origin, `${newsletterPath}/subscription-action`, {
    method: "POST",
    headers: { origin },
    body: new URLSearchParams({ action: "confirm", token: formUrl.searchParams.get("token") }),
  });
  assert.equal(confirmation.status, 303);
  assert.equal(confirmation.headers.get("Location"), "/jetpack/newsletter?result=confirmed");
  const complete = await request(origin, confirmation.headers.get("Location"));
  assert.match(await complete.text(), /Your subscription is confirmed/);
  assert.deepEqual(localState(), { views: 1, stage: "lead", subscription: "confirmed" });
  console.log(
    "Starter smoke passed: relocated portable archive, real HTTP routes, and persisted analytics, lead, and confirmed subscriber.",
  );
} catch (error) {
  console.error(log.replace(/token=[a-f0-9]+/gi, "token=[redacted]"));
  throw error;
} finally {
  await stopServer();
  rmSync(scratch, { recursive: true, force: true });
}
