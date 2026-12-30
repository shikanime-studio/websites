/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SITE?: string;
  readonly VITE_ACCOUNTS_SITE?: string;
  readonly VITE_FADE_SITE?: string;
  readonly VITE_SORTIES_SITE?: string;
  readonly VITE_TRANSFERT_SITE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
