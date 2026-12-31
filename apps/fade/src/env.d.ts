/// <reference types="@webgpu/types" />
/// <reference types="vite/client" />

declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    BETTER_AUTH_SECRET: string;
    ACCOUNTS_CLIENT_SECRET: string;
  }
}

interface ImportMetaEnv {
  readonly VITE_MIXPANEL_TOKEN?: string;
  readonly VITE_MIXPANEL_API_HOST?: string;
  readonly VITE_SITE?: string;
  readonly VITE_ACCOUNTS_SITE?: string;
  readonly VITE_TRANSFERT_SITE?: string;
  readonly VITE_BOITES_SITE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
