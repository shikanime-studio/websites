import { studioApp } from "@shikanime-studio/config/vite";
import { legalTexts } from "@shikanime-studio/foundation/legal/vite";
import { defineConfig } from "vite";
import { pages } from "./src/data/pages";

export default defineConfig({
  plugins: [
    // Its pages end with a slash, as each is a folder of the build.
    legalTexts({ wayTo: (page) => `../${page}/` }),
    studioApp({ app: "www", pages }),
  ],
});
