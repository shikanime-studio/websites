import process from "node:process";
import { studioApp } from "@shikanime-studio/config/vite";
import { legalTexts } from "@shikanime-studio/foundation/legal/vite";
import { guide } from "@shikanime-studio/guide/vite";
import { defineConfig } from "vite";

const { SORTIES_OFFLINE } = process.env;

export default defineConfig({
  plugins: [
    // Flags come from Cloudflare, which needs a login. The browser tests do
    // without, and get the fallback of every flag.
    studioApp({
      app: "sorties",
      worker: { remoteBindings: SORTIES_OFFLINE !== "true" },
    }),
    guide({ folder: new URL("guide/", import.meta.url), base: "/guide" }),
    legalTexts(),
  ],
});
