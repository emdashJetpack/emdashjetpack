import type { AstroIntegration } from "astro";

/** Injects DashCommerce subscription token exchange (sets the member session cookie). */
export default function jetpackMembershipPages(): AstroIntegration {
  return {
    name: "emdashjetpack-membership",
    hooks: {
      "astro:config:setup": ({ injectRoute }) => {
        injectRoute({
          pattern: "/jetpack/membership",
          entrypoint: new URL("./pages/MembershipExchange.astro", import.meta.url),
          prerender: false,
        });
      },
    },
  };
}
