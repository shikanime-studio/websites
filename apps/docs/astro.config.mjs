import { fileURLToPath } from "node:url";
import { satteri } from "@astrojs/markdown-satteri";
import react from "@astrojs/react";
import { studioSite } from "@shikanime-studio/config/astro";
import { defineConfig } from "astro/config";
import { checkLinks } from "./src/lib/check-links";
import { docsLinks, docsSummary } from "./src/lib/markdown";

const {
  adapter: _,
  integrations = [],
  ...site
} = studioSite({
  app: "docs",
  site: "https://docs.shikanime.studio",
  // An example is a part of the page that shows it.
  isListed: (address) => !address.includes("/examples/"),
});

// https://astro.build/config
export default defineConfig({
  ...site,
  // Files alone: no page depends on who asks for it, so there is no Worker.
  output: "static",
  // It would lie over the tabs at the foot of a phone.
  devToolbar: { enabled: false },
  integrations: [...integrations, react(), checkLinks()],
  vite: {
    ...site.vite,
    // Their code is TypeScript, which Node does not read by itself.
    ssr: { noExternal: [/^@shikanime-studio\//] },
    resolve: {
      alias: [
        {
          find: /^@tanstack\/react-start(?:\/server)?$/,
          replacement: fileURLToPath(
            new URL("src/lib/no-start.ts", import.meta.url),
          ),
        },
      ],
    },
  },
  markdown: {
    processor: satteri({
      mdastPlugins: [docsLinks, docsSummary],
      features: { smartPunctuation: false },
    }),
    // The first is drawn in the browser, by `src/scripts/diagrams.ts`, and the
    // others when the page is, by `src/components/reference`.
    syntaxHighlight: {
      type: "shiki",
      excludeLangs: ["mermaid", "example", "props"],
    },
    shikiConfig: {
      themes: { light: "github-light", dark: "github-dark" },
      defaultColor: "light-dark()",
    },
  },
});
