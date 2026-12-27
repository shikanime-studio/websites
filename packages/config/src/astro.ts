import type { AstroUserConfig } from "astro";
import cloudflare from "@astrojs/cloudflare";
import sitemap from "@astrojs/sitemap";
import {
  defaultLanguage,
  languages,
} from "@shikanime-studio/design/i18n/languages";
import tailwindcss from "@tailwindcss/vite";

/** How a site made of Astro pages is built for Cloudflare. */
export function studioSite(site: string): AstroUserConfig {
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
    ],
    output: "server",
    adapter: cloudflare({
      imageService: "compile",
      inspectorPort: false,
    }),
    site,
    vite: {
      plugins: [tailwindcss()],
      css: {
        transformer: "lightningcss",
      },
    },
  };
}
