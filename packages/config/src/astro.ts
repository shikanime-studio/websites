import type { AppName } from "@shikanime-studio/design/ports";
import type { AstroUserConfig } from "astro";
import cloudflare from "@astrojs/cloudflare";
import sitemap from "@astrojs/sitemap";
import {
  defaultLanguage,
  languages,
} from "@shikanime-studio/design/i18n/languages";
import { developmentPorts } from "@shikanime-studio/design/ports";
import offline from "@shikanime-studio/offline/astro";
import tailwindcss from "@tailwindcss/vite";

export interface StudioSiteOptions {
  readonly app: AppName;
  /** Where people find it. */
  readonly site: string;
  /** Picks the pages that search engines are told of, by their address. */
  readonly isListed?: (address: string) => boolean;
}

/** How a site made of Astro pages is built for Cloudflare. */
export function studioSite({
  app,
  site,
  isListed = () => true,
}: StudioSiteOptions): AstroUserConfig {
  return {
    integrations: [
      sitemap({
        filter: isListed,
        i18n: {
          defaultLocale: defaultLanguage,
          locales: Object.fromEntries(
            languages.map(({ code }) => [code, code]),
          ),
        },
      }),
      offline(),
    ],
    output: "server",
    adapter: cloudflare({
      imageService: "compile",
      inspectorPort: false,
    }),
    // No page keeps a session. Without this, each upload asks for a KV store that
    // Wrangler makes again, and fails, once a version was uploaded without one.
    session: false,
    site,
    server: { port: developmentPorts[app] },
    vite: {
      plugins: [tailwindcss()],
      css: {
        transformer: "lightningcss",
      },
    },
  };
}
