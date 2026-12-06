import { createLinkMonitorPlugin } from "../../link-monitor/src/create-plugin.ts";

import { SCOPED_ALLOWED_HOSTS } from "./allowed-hosts.ts";

const plugin = createLinkMonitorPlugin({
  mode: "allowlist",
  allowedHosts: SCOPED_ALLOWED_HOSTS,
});

export default plugin;
