import { studioApp } from "@shikanime-studio/config/vite";
import { sealedEffects } from "@shikanime-studio/effects/vite";
import { devtools } from "@tanstack/devtools-vite";
import typegpu from "unplugin-typegpu/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [devtools(), studioApp({ app: "fade" }), typegpu(), sealedEffects()],
  // Found up front: the dev server reloads the page for one that it finds later.
  optimizeDeps: {
    include: [
      "@shikanime-studio/people > @litertjs/core",
      "@shikanime-studio/people > @litertjs/core/wasm/litert_wasm_compat_internal.js",
    ],
  },
  // Bundled workers do not go through the plugins above.
  worker: { format: "es", plugins: () => [typegpu()] },
});
