/// <reference types="vite/client" />

declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    BUCKET: R2Bucket;
    BETTER_AUTH_SECRET: string;
    ACCOUNTS_CLIENT_SECRET: string;
    /** Who has a drive: addresses, apart by commas. Nobody without it. */
    DRIVE_OWNERS?: string;
  }
}
