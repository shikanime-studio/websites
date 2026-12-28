import type { PluginConfig } from "@cloudflare/vite-plugin";
import type { AppName } from "@shikanime-studio/design/ports";
import type { Plugin } from "vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import { developmentPorts } from "@shikanime-studio/design/ports";
import { studioStylex } from "@shikanime-studio/design/vite";
import { offlineApp } from "@shikanime-studio/offline/build";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";

/**
 * Serves the app on its own port, unless `--port` says another, and nowhere
 * else if that is taken: others look for it there.
 */
const onItsPort = (name: AppName): Plugin => ({
  name: "studio-port",
  config: ({ server }) => ({
    server: { port: server?.port ?? developmentPorts[name], strictPort: true },
  }),
});

/**
 * How an app on TanStack Start is built for Cloudflare, in the order the
 * plugins need. What only one app has goes before or after.
 */
export function studioApp(name: AppName, worker: PluginConfig = {}) {
  return [
    onItsPort(name),
    cloudflare({ viteEnvironment: { name: "ssr" }, ...worker }),
    tailwindcss(),
    tanstackStart(),
    studioStylex(),
    react(),
    offlineApp(),
  ];
}
