import { studioService } from "@shikanime-studio/config/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [studioService({ service: "boites" })],
});
