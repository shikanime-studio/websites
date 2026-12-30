import { studioApp } from "@shikanime-studio/config/vite";
import { legalTexts } from "@shikanime-studio/foundation/legal/vite";
import { guide } from "@shikanime-studio/guide/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    studioApp({ app: "support" }),
    guide({ folder: new URL("guide/", import.meta.url), base: "/guide" }),
    legalTexts(),
  ],
  // Support itself says which pages of other apps it answers.
  server: { cors: false },
});
