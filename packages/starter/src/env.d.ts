/// <reference types="astro/client" />

declare namespace Cloudflare {
  interface Env {
    JETPACK_PROJECT_SITE?: boolean;
    JETPACK_CMS_ENABLED?: boolean;
  }
}
