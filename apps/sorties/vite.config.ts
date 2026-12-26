import process from "node:process";
import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const { SORTIES_OFFLINE } = process.env;

export default defineConfig({
  plugins: [
    cloudflare({
      viteEnvironment: { name: "ssr" },
      // Flags come from Cloudflare, which needs a login. The browser tests do
      // without, and get the fallback of every flag.
      remoteBindings: SORTIES_OFFLINE !== "true",
    }),
    tailwindcss(),
    tanstackStart(),
    react(),
  ],
});
