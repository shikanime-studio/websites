/// <reference types="vite/client" />

declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    BUCKET: R2Bucket;
    BETTER_AUTH_SECRET: string;
    ACCOUNTS_CLIENT_SECRET: string;
    /**
     * Transfert's own client of Google, for who keeps files in their Google
     * Drive. Without it, nobody can connect one.
     */
    GOOGLE_CLIENT_ID?: string;
    GOOGLE_CLIENT_SECRET?: string;
    /** Not in `wrangler.jsonc` while the studio has no service for email. */
    EMAIL?: SendEmail;
    /** Who has room in our storage: addresses, apart by commas. */
    DRIVE_OWNERS?: string;
  }
}

interface ImportMetaEnv {
  readonly VITE_SITE?: string;
  readonly VITE_ACCOUNTS_SITE?: string;
  readonly VITE_FADE_SITE?: string;
  readonly VITE_SORTIES_SITE?: string;
  readonly VITE_GOOGLE_API?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
