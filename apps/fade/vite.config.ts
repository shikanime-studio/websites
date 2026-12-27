import { studioApp } from "@shikanime-studio/config/vite";
import { devtools } from "@tanstack/devtools-vite";
import typegpu from "unplugin-typegpu/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [devtools(), studioApp("fade"), typegpu()],
  // Bundled workers do not go through the plugins above.
  worker: { format: "es", plugins: () => [typegpu()] },
});
