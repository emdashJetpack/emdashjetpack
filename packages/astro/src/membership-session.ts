import { JETPACK_MEMBERSHIPS_PLUGIN_ID, jetpackPluginBasePath } from "./plugin-paths.js";

const SESSION_COOKIE = "jetpack_member";

export { SESSION_COOKIE };

export async function checkMemberAccess(
  siteOrigin: string,
  sessionToken?: string | null,
): Promise<boolean> {
  if (!sessionToken) return false;
  const url = new URL(
    `${jetpackPluginBasePath(JETPACK_MEMBERSHIPS_PLUGIN_ID)}/session-check`,
    siteOrigin,
  );
  url.searchParams.set("sessionToken", sessionToken);
  try {
    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return false;
    const body = (await response.json()) as { success?: boolean; data?: { active?: boolean } };
    return Boolean(body.success && body.data?.active);
  } catch {
    return false;
  }
}
