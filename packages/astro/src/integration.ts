import type { AstroIntegration } from "astro";

export default function jetpackNewsletterPages(): AstroIntegration {
  return {
    name: "emdashjetpack-newsletter",
    hooks: {
      "astro:config:setup": ({ injectRoute }) => {
        injectRoute({
          pattern: "/jetpack/newsletter",
          entrypoint: new URL("./pages/NewsletterAction.astro", import.meta.url),
          prerender: false,
        });
      },
    },
  };
}
