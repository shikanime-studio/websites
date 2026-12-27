import cloudflare from "@astrojs/cloudflare";
import sitemap from "@astrojs/sitemap";
import {
  defaultLanguage,
  languages,
} from "@shikanime-studio/design/i18n/languages";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

// https://astro.build/config
export default defineConfig({
  integrations: [
    sitemap({
      i18n: {
        defaultLocale: defaultLanguage,
        locales: Object.fromEntries(languages.map(({ code }) => [code, code])),
      },
    }),
  ],
  output: "server",
  adapter: cloudflare({
    imageService: "compile",
    inspectorPort: false,
  }),
  site: "https://links.shikanime.studio",
  vite: {
    plugins: [tailwindcss()],
    css: {
      transformer: "lightningcss",
    },
  },
});
