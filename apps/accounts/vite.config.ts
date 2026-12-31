import { studioApp } from "@shikanime-studio/config/vite";
import { legalTexts } from "@shikanime-studio/foundation/legal/vite";
import { guide } from "@shikanime-studio/guide/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    // The plugin of Vite has no flags on this computer: it would ask
    // Cloudflare, which needs a login.
    studioApp({ app: "accounts", worker: { remoteBindings: false } }),
    guide({ folder: new URL("guide/", import.meta.url), base: "/guide" }),
    legalTexts(),
  ],
  // Accounts itself says which pages of other apps it answers.
  server: { cors: false },
});
