import { studioApp } from "@shikanime-studio/config/vite";
import { markdown } from "@shikanime-studio/markdown/vite";
import { defineConfig } from "vite";
import { checkLinks } from "./src/lib/check-links";
import { drawn, readPage } from "./src/lib/text/read-page";
import { writtenAddresses } from "./src/lib/written-addresses";

export default defineConfig({
  plugins: [
    markdown({ read: readPage, drawn }),
    studioApp({
      app: "docs",
      pages: writtenAddresses(),
      languages: ["en"],
      // No page depends on who asks for it.
      worker: false,
    }),
    checkLinks(),
  ],
});
