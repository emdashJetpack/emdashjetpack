import { createSandboxRunner as createCloudflareRunner } from "@emdash-cms/cloudflare/sandbox";

const fixtureOrigin = "https://memberships-fixture.test";
const socialDestination = "https://social-webhook.jetpack-smoke.test/receive";
import { fixtureToken } from "./membership-token.mjs";
const providerPath = "/_emdash/api/plugins/dashcommerce/subscriptions/state";

export function createSandboxRunner(options) {
  const normal = createCloudflareRunner(options);
  const membership = createCloudflareRunner({
    ...options,
    siteInfo: { ...options.siteInfo, url: fixtureOrigin },
    async httpFetch(input, init) {
      const url = new URL(input);
      if (
        url.origin !== fixtureOrigin ||
        url.pathname !== providerPath ||
        (init?.method ?? "GET") !== "GET"
      ) {
        return new Response(null, { status: 502 });
      }
      if (url.searchParams.get("token") !== fixtureToken) {
        return new Response(null, { status: 404 });
      }
      return Response.json({ subscription: { id: "smoke-subscription", status: "active" } });
    },
  });

  const social = createCloudflareRunner({
    ...options,
    async httpFetch(input, init) {
      const request = new Request(input, init);
      if (request.url !== socialDestination || request.method !== "POST") {
        return new Response(null, { status: 422 });
      }
      const payload = await request.json();
      const link = new URL(payload.url);
      const accepted =
        payload.destination === "news" &&
        payload.title === "npm social delivery" &&
        request.headers.get("Idempotency-Key") === payload.id &&
        link.pathname === "/posts/npm-social-delivery" &&
        link.searchParams.get("utm_content") === "news";
      return new Response(null, { status: accepted ? 204 : 422 });
    },
  });

  const runners = new Map([
    ["emdashjetpack-memberships", membership],
    ["emdashjetpack-social", social],
  ]);
  const load = (manifest, code) => (runners.get(manifest.id) ?? normal).load(manifest, code);
  const terminateAll = async () =>
    Promise.all([normal, ...runners.values()].map((runner) => runner.terminateAll()));

  return new Proxy(normal, {
    get(target, property) {
      if (property === "load") return load;
      if (property === "terminateAll") return terminateAll;
      const value = Reflect.get(target, property);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}
