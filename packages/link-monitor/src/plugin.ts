import { createLinkMonitorPlugin } from "./create-plugin.js";
import { UNRESTRICTED_NETWORK_POLICY } from "./network-policy.js";

const plugin = createLinkMonitorPlugin(UNRESTRICTED_NETWORK_POLICY);

export default plugin;
