import type { PluginConfig } from "@cloudflare/vite-plugin";
import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { AppName } from "@shikanime-studio/design/ports";
import type { Plugin } from "vite";
import process from "node:process";
import { cloudflare } from "@cloudflare/vite-plugin";
import {
  defaultLanguage,
  languages,
} from "@shikanime-studio/design/i18n/languages";
import { developmentPorts } from "@shikanime-studio/design/ports";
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

/**
 * The pages are written by asking the app for them, from the process that also
 * answers. `localhost` can have two addresses, and Node gives the first one a
 * quarter of a second before it tries the other, where nobody listens. A page
 * that takes longer to draw then fails the build. One address has no such wait.
 */
const onOneAddress: Plugin = {
  name: "studio:one-address",
  config: () => {
    const { TSS_PRERENDERING: writing } = process.env;
    return writing === "true" ? { preview: { host: "127.0.0.1" } } : undefined;
  },
};

/**
 * Where a line of the built server is in our own code. Cloudflare gets it with
 * the Worker, and shows an error at the line we wrote. Browsers don't get it.
 */
const mapsOfWorker: Plugin = {
  name: "studio:maps-of-worker",
  config: () => ({ environments: { ssr: { build: { sourcemap: true } } } }),
};

/** Each page in each language, as a file. */
const written = (
  pages: readonly string[],
  spoken: readonly Language[] = languages.map(({ code }) => code),
) => ({
  pages: spoken.flatMap((code) =>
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
  /** The languages that `pages` are written in, when not in all of them. */
  readonly languages?: readonly Language[];
  /**
   * What `@cloudflare/vite-plugin` is told, where an app needs more. It is
   * `false` for an app that is files alone, all of them in `pages`.
   */
  readonly worker?: PluginConfig | false;
}

/**
 * How an app on TanStack Start is built for Cloudflare, in the order the
 * plugins need. What only one app has goes before or after.
 */
export function studioApp({
  app,
  pages,
  languages: spoken,
  worker,
}: StudioAppOptions) {
  return [
    devtools(),
    onPort(developmentPorts[app]),
    onOneAddress,
    mapsOfWorker,
    worker === false
      ? []
      : cloudflare({ viteEnvironment: { name: "ssr" }, ...worker }),
    tailwindcss(),
    tanstackStart({
      ...(pages && written(pages, spoken)),
      // The route tree is written as `nix fmt` leaves it.
      router: { quoteStyle: "double", semicolons: true },
    }),
    studioStylex(),
    react(),
    offline({ prerender: pages !== undefined }),
  ];
}
