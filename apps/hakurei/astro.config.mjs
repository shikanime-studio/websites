import { studioSite } from "@shikanime-studio/config/astro";
import { defineConfig } from "astro/config";

// https://astro.build/config
export default defineConfig(
  studioSite({ app: "hakurei", site: "https://hakurei.shikanime.studio" }),
);
