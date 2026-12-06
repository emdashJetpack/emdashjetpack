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

async function postJson(origin, path, data, { headers, status = 200 } = {}) {
  const response = await request(origin, path, {
    method: "POST",
    headers: { origin, "Content-Type": "application/json", ...headers },
    body: JSON.stringify(data),
  });
  const body = await response.json();
  assert.equal(
    response.status,
    status,
    `${path} returned HTTP ${response.status} (${body.error?.code ?? "unknown"})`,
  );
  assert.equal(body.success, true, `${path} skipped the EmDash success envelope`);
  return body.data;
}

async function verifyRelatedPosts(origin, headers) {
  const posts = "/_emdash/api/content/posts";
  const { term } = await postJson(
    origin,
    "/_emdash/api/taxonomies/tag/terms",
    { label: "Jetpack ranking fixture" },
    { headers, status: 201 },
  );

  async function publish(slug, title, publishedAt, term) {
    const { item } = await postJson(
      origin,
      posts,
      { slug, data: { title }, ...(term ? { taxonomies: { tag: [term.slug] } } : {}) },
      { headers, status: 201 },
    );
    await postJson(origin, `${posts}/${item.id}/publish`, { publishedAt }, { headers });
    return item;
  }

  const ranked = await publish(
    "ranked-fixture",
    "Taxonomy-ranked fixture",
    "2020-01-01T00:00:00.000Z",
    term,
  );
  await publish("recent-fixture", "More recent fallback fixture", "2021-01-01T00:00:00.000Z");
  const source = await publish(
    "source-fixture",
    "Related posts source",
    "2022-01-01T00:00:00.000Z",
    term,
  );
  const route = `/_emdash/api/plugins/emdashjetpack/related?collection=posts&id=${source.id}`;
  async function readRelated() {
    const result = await request(origin, route);
    assert.equal(result.status, 200);
    return (await result.json()).data.items;
  }
  await waitFor(
    async () => {
      const items = await readRelated();
      return items[0]?.slug === "ranked-fixture";
    },
    "taxonomy-ranked content",
    10_000,
  );

  const page = await request(origin, "/posts/source-fixture");
  assert.equal(page.status, 200);
  const rankedPage = await page.text();
  assert.match(rankedPage, /class="jetpack-related__title"[^>]*><a[^>]*>Taxonomy-ranked fixture/);
  assert.doesNotMatch(rankedPage, /id="continue-reading-fallback"/);

  await postJson(origin, `${posts}/${ranked.id}/unpublish`, {}, { headers });
  await waitFor(
    async () => (await readRelated()).length === 0,
    "unpublished related content removal",
  );
  const fallback = await request(origin, "/posts/source-fixture");
  assert.equal(fallback.status, 200);
  const fallbackPage = await fallback.text();
  assert.match(fallbackPage, /id="continue-reading-fallback"/);
  assert.match(fallbackPage, /More recent fallback fixture/);
  assert.doesNotMatch(fallbackPage, /Taxonomy-ranked fixture/);
}

async function verifyMigratedSeo(origin, headers) {
  for (const collection of ["posts", "pages"]) {
    // The live exporter writes regular fields with this shape.
    await postJson(
      origin,
      "/_emdash/api/import/wordpress/prepare",
      {
        postTypes: [
          {
            name: collection === "posts" ? "post" : "page",
            collection,
            fields: [
              { slug: "seo_title", label: "SEO Title", type: "string", required: false },
              { slug: "seo_description", label: "SEO Description", type: "text", required: false },
            ],
          },
        ],
      },
      { headers },
    );
    const slug = "migrated-entry";
    const fallback = collection === "posts";
    const created = await postJson(
      origin,
      `/_emdash/api/content/${collection}`,
      {
        slug,
        data: {
          title: "WordPress article",
          seo_title: "Rank Math title",
          seo_description: "Rank Math description",
        },
        ...(fallback
          ? {}
          : { seo: { title: "Native SEO title", description: "Native SEO description" } }),
      },
      { headers, status: 201 },
    );
    await postJson(
      origin,
      `/_emdash/api/content/${collection}/${created.item.id}/publish`,
      {},
      { headers },
    );
    assert.equal(created.item.slug, slug);
    const destination = `/${collection}/${slug}`;
    if (fallback) {
      const oldPath = "/2022/12/migrated-entry";
      await postJson(
        origin,
        "/_emdash/api/redirects",
        { source: oldPath, destination, type: 301 },
        { headers, status: 201 },
      );
      const redirected = await request(origin, oldPath);
      assert.equal(redirected.status, 301);
      assert.equal(new URL(redirected.headers.get("Location"), origin).pathname, destination);
    }
    const entry = await request(origin, destination);
    assert.equal(entry.status, 200);
    const html = await entry.text();
    const title = fallback ? "Rank Math title" : "Native SEO title";
    const description = fallback ? "Rank Math description" : "Native SEO description";
    assert.ok(html.includes(`<title>${title}`));
    assert.ok(html.includes(`name="description" content="${description}"`));
    assert.ok(html.includes(`rel="canonical" href="${origin}${destination}"`));
  }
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
      (SELECT json_extract(data, '$.name') FROM _plugin_storage
        WHERE collection = 'contacts' AND json_extract(data, '$.email') = '${leadEmail}') AS leadName,
      (SELECT json_extract(data, '$.source') FROM _plugin_storage
        WHERE collection = 'contacts' AND json_extract(data, '$.email') = '${leadEmail}') AS leadSource,
      (SELECT json_extract(data, '$.tags[0]') FROM _plugin_storage
        WHERE collection = 'contacts' AND json_extract(data, '$.email') = '${leadEmail}') AS leadTag,
      (SELECT json_extract(data, '$.timeline[1].summary') FROM _plugin_storage
        WHERE collection = 'contacts' AND json_extract(data, '$.email') = '${leadEmail}') AS leadNote,
      (SELECT count(*) FROM _plugin_storage WHERE collection = 'contacts') AS contactCount,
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
  async function startServer() {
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
          if (error.cause instanceof TypeError || error.cause?.name === "TimeoutError")
            return false;
          throw error;
        }
      },
      "the EmDash health route",
      90_000,
    );
  }
  await startServer();

  const setup = await request(origin, "/_emdash/api/setup/dev-bypass?content=0", {
    method: "POST",
    headers: { origin },
  });
  assert.equal(setup.status, 200, "Isolated local starter setup failed");
  const cookie = setup.headers
    .getSetCookie()
    .map((line) => line.split(";", 1)[0])
    .join("; ");
  assert.ok(cookie, "Dev setup did not establish an admin session");
  // The runtime reads the canonical site URL on startup, and dev setup just created it.
  await stopServer();
  await startServer();
  const demo = await request(origin, "/jetpack");
  assert.equal(demo.status, 200);
  assert.equal(demo.headers.get("Cache-Control"), "private, no-store");
  const page = await demo.text();
  assert.match(page, /Members only/);
  assert.doesNotMatch(page, /You are viewing member-only copy/);
  const exchange = await request(origin, "/jetpack/membership?redirect=/jetpack");
  assert.equal(exchange.status, 303);
  assert.equal(exchange.headers.get("Location"), "/jetpack");
  assert.equal(exchange.headers.get("Cache-Control"), "private, no-store");
  assert.match(page, /\/_emdash\/api\/plugins\/emdashjetpack\/beacon/);
  assert.match(page, /action="\/_emdash\/api\/plugins\/emdashjetpack-crm\/leads"/);
  assert.match(page, /action="\/_emdash\/api\/plugins\/emdashjetpack-newsletter\/subscribe"/);

  assert.deepEqual(
    await postJson(origin, "/_emdash/api/plugins/emdashjetpack/beacon", { path: "/jetpack" }),
    { accepted: true },
  );
  const lead = await postJson(origin, "/_emdash/api/plugins/emdashjetpack-crm/leads", {
    email: leadEmail,
    name: "Starter Smoke",
    source: "jetpack-demo",
    tags: ["demo"],
    notes: "Follow up",
  });
  const leadState = {
    views: 1,
    stage: "lead",
    leadName: "Starter Smoke",
    leadSource: "jetpack-demo",
    leadTag: "demo",
    leadNote: "Follow up",
    contactCount: 1,
  };
  assert.deepEqual(
    await postJson(origin, "/_emdash/api/plugins/emdashjetpack-crm/leads", {
      email: "spam@example.test",
      website_url: "filled",
    }),
    { ok: false, error: "spam_rejected" },
  );
  const invalid = await postJson(origin, "/_emdash/api/plugins/emdashjetpack-crm/leads", {
    email: "invalid",
  });
  assert.equal(invalid.error, "invalid_payload");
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
  assert.deepEqual(localState(), { ...leadState, subscription: "pending" });

  const confirmation = await request(origin, `${newsletterPath}/subscription-action`, {
    method: "POST",
    headers: { origin },
    body: new URLSearchParams({ action: "confirm", token: formUrl.searchParams.get("token") }),
  });
  assert.equal(confirmation.status, 303);
  assert.equal(confirmation.headers.get("Location"), "/jetpack/newsletter?result=confirmed");
  const complete = await request(origin, confirmation.headers.get("Location"));
  assert.match(await complete.text(), /Your subscription is confirmed/);
  assert.deepEqual(localState(), { ...leadState, subscription: "confirmed" });
  assert.deepEqual(
    await postJson(origin, `${newsletterPath}/subscribe`, {
      email: subscriberEmail,
      listId: "alternate",
    }),
    { ok: false, error: "list_mismatch" },
  );
  const adminHeaders = { Cookie: cookie, "X-EmDash-Request": "1" };
  await verifyRelatedPosts(origin, adminHeaders);
  await verifyMigratedSeo(origin, adminHeaders);
  console.log(
    "Starter smoke passed: relocated portable archive, real HTTP routes, migrated SEO and redirects, and persisted analytics, lead, and confirmed subscriber.",
  );
} catch (error) {
  console.error(log.replace(/token=[a-f0-9]+/gi, "token=[redacted]"));
  throw error;
} finally {
  await stopServer();
  rmSync(scratch, { recursive: true, force: true });
}
