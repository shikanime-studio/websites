import { studioApp } from "@shikanime-studio/config/vite";
import { markdown } from "@shikanime-studio/markdown/vite";
import { defineConfig } from "vite";
import { pages } from "./src/data/pages";
import { readLegalText } from "./src/lib/legal/read-legal-text";

export default defineConfig({
  // Its build on Cloudflare has the settings of Mixpanel under this name.
  envPrefix: ["VITE_", "PUBLIC_"],
  plugins: [
    markdown({ read: readLegalText }),
    studioApp({ app: "www", pages }),
  ],
});
