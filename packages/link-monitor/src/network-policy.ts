export type LinkMonitorNetworkPolicy =
  | { mode: "unrestricted" }
  | { mode: "allowlist"; allowedHosts: readonly string[] };

export const UNRESTRICTED_NETWORK_POLICY: LinkMonitorNetworkPolicy = { mode: "unrestricted" };
