import process from "node:process";
import { studioApp } from "@shikanime-studio/config/vite";
import { defineConfig } from "vite";

const { SORTIES_OFFLINE } = process.env;

export default defineConfig({
  plugins: [
    // Flags come from Cloudflare, which needs a login. The browser tests do
    // without, and get the fallback of every flag.
    studioApp("sorties", { remoteBindings: SORTIES_OFFLINE !== "true" }),
  ],
});
