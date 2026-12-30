import type { PluginConfig } from "@cloudflare/vite-plugin";
import type { AppName, ServiceName } from "@shikanime-studio/design/ports";
import type { Plugin } from "vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import {
  defaultLanguage,
  languages,
} from "@shikanime-studio/design/i18n/languages";
import { developmentPorts, servicePorts } from "@shikanime-studio/design/ports";
import { studioStylex } from "@shikanime-studio/design/vite";
import offline from "@shikanime-studio/offline/vite";
import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";

/**
 * Serves the app on its own port, unless `--port` says another, and nowhere
 * else if that is taken: others look for it there.
 */
const onPort = (port: number): Plugin => ({
  name: "studio:port",
  config: ({ server }) => ({
    server: { port: server?.port ?? port, strictPort: true },
  }),
});

/** Each page in each language, as a file. The Worker answers what else comes. */
const written = (pages: readonly string[]) => ({
  pages: languages.flatMap(({ code }) =>
    pages.map((page) => ({
      path: code === defaultLanguage ? page : `/${code}${page}`,
    })),
  ),
  prerender: {
    enabled: true,
    autoStaticPathsDiscovery: false,
    crawlLinks: false,
  },
});

export interface StudioAppOptions {
  readonly app: AppName;
  /**
   * The addresses, in the default language, of an app whose pages are the same
   * for everyone, such as `/shikanime/`. They are written when it is built.
   */
  readonly pages?: readonly string[];
  /** What `@cloudflare/vite-plugin` is told, where an app needs more. */
  readonly worker?: PluginConfig;
}

/**
 * How an app on TanStack Start is built for Cloudflare, in the order the
 * plugins need. What only one app has goes before or after.
 */
export function studioApp({ app, pages, worker }: StudioAppOptions) {
  return [
    devtools(),
    onPort(developmentPorts[app]),
    cloudflare({ viteEnvironment: { name: "ssr" }, ...worker }),
    tailwindcss(),
    tanstackStart(pages && written(pages)),
    studioStylex(),
    react(),
    offline({ prerender: pages !== undefined }),
  ];
}

/** How a service is built, which has a Worker and no page. */
export const studioService = ({
  service,
}: {
  readonly service: ServiceName;
}) => [onPort(servicePorts[service]), cloudflare()];
