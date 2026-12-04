/// <reference types="vite/client" />

/**
 * Secrets are not in wrangler.jsonc, so the generated runtime types do not
 * know them. Merging them into the same namespace keeps one `env` type.
 */
declare namespace Cloudflare {
  interface Env {
    BETTER_AUTH_SECRET: string;
    ACCOUNTS_CLIENT_SECRET: string;
    GOOGLE_CLIENT_SECRET: string;
    GOOGLE_MAPS_API_KEY?: string;
  }
}

interface ImportMetaEnv {
  readonly VITE_PUBLIC_GOOGLE_CLIENT_ID: string;
  readonly VITE_SITE: string;
  readonly VITE_ACCOUNTS_SITE: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
