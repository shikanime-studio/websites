import { studioApp } from "@shikanime-studio/config/vite";
import { legalTexts } from "@shikanime-studio/foundation/legal/vite";
import { guide } from "@shikanime-studio/guide/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    // The plugin of Vite has no flags on this computer: it would ask
    // Cloudflare, which needs a login. Each limit is what the table of plans
    // says instead.
    studioApp({ app: "boites", worker: { remoteBindings: false } }),
    guide({ folder: new URL("guide/", import.meta.url), base: "/guide" }),
    legalTexts(),
  ],
});
