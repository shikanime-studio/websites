/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly PUBLIC_MIXPANEL_TOKEN?: string;
  readonly PUBLIC_MIXPANEL_API_HOST?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
