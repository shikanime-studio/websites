import { satteri } from "@astrojs/markdown-satteri";
import { studioSite } from "@shikanime-studio/config/astro";
import { defineConfig } from "astro/config";
import { checkLinks } from "./src/lib/check-links";
import { docsLinks, docsSummary } from "./src/lib/markdown";

const {
  adapter: _,
  integrations = [],
  ...site
} = studioSite({ app: "docs", site: "https://docs.shikanime.studio" });

// https://astro.build/config
export default defineConfig({
  ...site,
  // Files alone: no page depends on who asks for it, so there is no Worker.
  output: "static",
  // It would lie over the tabs at the foot of a phone.
  devToolbar: { enabled: false },
  integrations: [...integrations, checkLinks()],
  markdown: {
    processor: satteri({
      mdastPlugins: [docsLinks, docsSummary],
      features: { smartPunctuation: false },
    }),
    // Drawn in the browser, by `src/scripts/diagrams.ts`.
    syntaxHighlight: { type: "shiki", excludeLangs: ["mermaid"] },
    shikiConfig: {
      themes: { light: "github-light", dark: "github-dark" },
      defaultColor: "light-dark()",
    },
  },
});
