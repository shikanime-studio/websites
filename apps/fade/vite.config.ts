import { studioApp } from "@shikanime-studio/config/vite";
import { sealedEffects } from "@shikanime-studio/effects/vite";
import { guide } from "@shikanime-studio/guide/vite";
import typegpu from "unplugin-typegpu/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    studioApp({ app: "fade" }),
    typegpu(),
    sealedEffects(),
    guide({ folder: new URL("guide/", import.meta.url), base: "/guide" }),
  ],
  // Found up front: the dev server reloads the page for one that it finds later.
  optimizeDeps: {
    include: [
      "@shikanime-studio/harness > @agentclientprotocol/sdk/unstable",
      "@shikanime-studio/harness > @earendil-works/pi-agent-core",
      "@shikanime-studio/harness > @earendil-works/pi-ai",
      "@shikanime-studio/harness > @earendil-works/pi-ai/api/anthropic-messages.lazy",
      "@shikanime-studio/harness > @earendil-works/pi-ai/api/google-generative-ai.lazy",
      "@shikanime-studio/harness > @earendil-works/pi-ai/api/openai-completions.lazy",
      "@shikanime-studio/harness > @earendil-works/pi-ai/providers/anthropic.models",
      "@shikanime-studio/harness > @earendil-works/pi-ai/providers/google.models",
      "@shikanime-studio/harness > @earendil-works/pi-ai/providers/openrouter.models",
      "@shikanime-studio/people > @litertjs/core",
      "@shikanime-studio/people > @litertjs/core/wasm/litert_wasm_compat_internal.js",
    ],
  },
  // Bundled workers do not go through the plugins above.
  worker: { format: "es", plugins: () => [typegpu()] },
});
