import { studioApp } from "@shikanime-studio/config/vite";
import { sealedEffects } from "@shikanime-studio/effects/vite";
import { legalTexts } from "@shikanime-studio/foundation/legal/vite";
import { guide } from "@shikanime-studio/guide/vite";
import { sealedModules } from "@shikanime-studio/modules/vite";
import typegpu from "unplugin-typegpu/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    studioApp({ app: "fade" }),
    typegpu(),
    sealedEffects(),
    sealedModules(),
    guide({
      folder: new URL("guide/", import.meta.url),
      base: "/guide",
      modules: {
        folders: [
          "../../packages/effects/own/",
          "../../packages/images/src/engine/plugins/",
          "src/lib/",
        ].map((folder) => new URL(folder, import.meta.url)),
        base: "/modules",
        part: "guide",
      },
    }),
    legalTexts(),
  ],
  // Found up front: the dev server reloads the page for one that it finds later.
  optimizeDeps: {
    include: [
      "@shikanime-studio/harness > @agentclientprotocol/sdk/unstable",
      "@shikanime-studio/harness > @earendil-works/pi-agent-core",
      "@shikanime-studio/harness > @earendil-works/pi-ai",
      "@shikanime-studio/harness > @earendil-works/pi-ai/api/openai-completions.lazy",
      "@shikanime-studio/harness > @earendil-works/pi-ai/providers/huggingface.models",
      "@shikanime-studio/harness > @earendil-works/pi-ai/providers/openrouter.models",
      "@shikanime-studio/people > @litertjs/core",
      "@shikanime-studio/people > @litertjs/core/wasm/litert_wasm_compat_internal.js",
    ],
  },
  // Bundled workers do not go through the plugins above.
  worker: { format: "es", plugins: () => [typegpu()] },
});
