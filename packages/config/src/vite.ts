import type { PluginConfig } from "@cloudflare/vite-plugin";
import { cloudflare } from "@cloudflare/vite-plugin";
import { studioStylex } from "@shikanime-studio/design/vite";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";

/**
 * How an app on TanStack Start is built for Cloudflare, in the order the
 * plugins need. What only one app has goes before or after.
 */
export function studioApp(worker: PluginConfig = {}) {
  return [
    cloudflare({ viteEnvironment: { name: "ssr" }, ...worker }),
    tailwindcss(),
    tanstackStart(),
    studioStylex(),
    react(),
  ];
}
