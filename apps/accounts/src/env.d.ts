/// <reference types="vite/client" />

declare namespace Cloudflare {
  interface Env {
    BETTER_AUTH_SECRET: string;
    GOOGLE_CLIENT_SECRET: string;
    /** Not in `wrangler.jsonc` while the studio has no service for email. */
    EMAIL?: SendEmail;
  }
}

interface ImportMetaEnv {
  readonly VITE_PUBLIC_GOOGLE_CLIENT_ID: string;
  readonly VITE_SITE: string;
  readonly VITE_TRANSFERT_SITE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
