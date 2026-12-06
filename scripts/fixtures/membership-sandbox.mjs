import { createSandboxRunner as createCloudflareRunner } from "@emdash-cms/cloudflare/sandbox";

const fixtureOrigin = "https://memberships-fixture.test";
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
      return Response.json({ id: "smoke-subscription", status: "active" });
    },
  });

  const load = (manifest, code) =>
    (manifest.id === "emdashjetpack-memberships" ? membership : normal).load(manifest, code);
  const terminateAll = async () => Promise.all([normal.terminateAll(), membership.terminateAll()]);

  return new Proxy(normal, {
    get(target, property) {
      if (property === "load") return load;
      if (property === "terminateAll") return terminateAll;
      const value = Reflect.get(target, property);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}
