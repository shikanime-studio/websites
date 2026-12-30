/// <reference types="vite/client" />

declare namespace Cloudflare {
  interface Env {
    BETTER_AUTH_SECRET: string;
    ACCOUNTS_CLIENT_SECRET: string;
    /** Without it, nobody can connect their Google Drive. */
    GOOGLE_CLIENT_SECRET?: string;
  }
}

interface ImportMetaEnv {
  readonly VITE_SITE?: string;
  readonly VITE_ACCOUNTS_SITE?: string;
  readonly VITE_FADE_SITE?: string;
  readonly VITE_SORTIES_SITE?: string;
  readonly VITE_TRANSFERT_SITE?: string;
  readonly VITE_GOOGLE_API?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
