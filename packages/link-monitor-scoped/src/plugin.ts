import { createLinkMonitorPlugin } from "../../link-monitor/src/create-plugin.ts";

import { SCOPED_ALLOWED_HOSTS } from "./allowed-hosts.ts";

export function createScopedLinkMonitor(allowedHosts: readonly string[]) {
  if (allowedHosts.length === 0) {
    throw new Error("Scoped Link Monitor requires at least one allowed hostname");
  }
  return createLinkMonitorPlugin({ mode: "allowlist", allowedHosts: [...allowedHosts] });
}

export default createScopedLinkMonitor(SCOPED_ALLOWED_HOSTS);
