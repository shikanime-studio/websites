import { studioApp } from "@shikanime-studio/config/vite";
import { guide } from "@shikanime-studio/guide/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    studioApp({ app: "accounts" }),
    guide({ folder: new URL("guide/", import.meta.url), base: "/guide" }),
  ],
  // Accounts itself says which pages of other apps it answers.
  server: { cors: false },
});
