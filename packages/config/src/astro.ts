import type { AppName } from "@shikanime-studio/design/ports";
import type { AstroUserConfig } from "astro";
import cloudflare from "@astrojs/cloudflare";
import sitemap from "@astrojs/sitemap";
import {
  defaultLanguage,
  languages,
} from "@shikanime-studio/design/i18n/languages";
import { developmentPorts } from "@shikanime-studio/design/ports";
import { offlineSite } from "@shikanime-studio/offline/build";
import tailwindcss from "@tailwindcss/vite";

/** How a site made of Astro pages is built for Cloudflare. */
export function studioSite(name: AppName, site: string): AstroUserConfig {
  return {
    integrations: [
      sitemap({
        i18n: {
          defaultLocale: defaultLanguage,
          locales: Object.fromEntries(
            languages.map(({ code }) => [code, code]),
          ),
        },
      }),
      offlineSite(),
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
    server: { port: developmentPorts[name] },
    vite: {
      plugins: [tailwindcss()],
      css: {
        transformer: "lightningcss",
      },
    },
  };
}
