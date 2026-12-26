import { cloudflare } from "@cloudflare/vite-plugin";
import { studioStylex } from "@shikanime-studio/design/vite";
import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import typegpu from "unplugin-typegpu/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    devtools(),
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tailwindcss(),
    tanstackStart(),
    studioStylex(),
    react(),
    typegpu(),
  ],
  // Bundled workers do not go through the plugins above.
  worker: { format: "es", plugins: () => [typegpu()] },
});
