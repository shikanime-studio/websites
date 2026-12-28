import { satteri } from "@astrojs/markdown-satteri";
import { studioSite } from "@shikanime-studio/config/astro";
import { defineConfig } from "astro/config";
import { legalMarkdown } from "./src/lib/legal-markdown";

// https://astro.build/config
export default defineConfig({
  ...studioSite("www", "https://shikanime.studio"),
  markdown: {
    processor: satteri({
      mdastPlugins: [legalMarkdown],
      features: { smartPunctuation: false },
    }),
  },
});
