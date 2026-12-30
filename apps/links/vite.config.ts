import { studioApp } from "@shikanime-studio/config/vite";
import { defineConfig } from "vite";
import { handles, pageOf } from "./src/lib/profiles";

export default defineConfig({
  // Its build on Cloudflare has the settings of Mixpanel under this name.
  envPrefix: ["VITE_", "PUBLIC_"],
  plugins: [studioApp({ app: "links", pages: handles.map(pageOf) })],
});
