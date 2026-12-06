import { createLinkMonitorPlugin } from "../../link-monitor/src/create-plugin.ts";
import { UNRESTRICTED_NETWORK_POLICY } from "./network-policy.ts";

const plugin = createLinkMonitorPlugin(UNRESTRICTED_NETWORK_POLICY);

export default plugin;
