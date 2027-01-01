import { fileURLToPath } from "node:url";
import { componentTests } from "@shikanime-studio/config/vitest";
import { sealedEffects } from "@shikanime-studio/effects/vite";
import { sealedModules } from "@shikanime-studio/modules/vite";
import typegpu from "unplugin-typegpu/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // What Fade's own effects import, for the tests that run one.
  resolve: {
    alias: {
      fade: fileURLToPath(
        new URL("../../packages/effects/src/fade.ts", import.meta.url),
      ),
    },
  },
  plugins: [sealedEffects(), sealedModules(), typegpu()],
  test: componentTests({
    pages: [
      "src/lib/actions/own-actions.spec.ts",
      "src/lib/actions/run-action.spec.ts",
      "src/lib/ask/sign-in.spec.ts",
      "src/lib/compatibility/checks.spec.ts",
      "src/lib/desks/desk-atoms.spec.ts",
      "src/lib/desks/desk-copies.spec.ts",
      "src/lib/details/write-details.spec.ts",
      "src/lib/edits/edit-session.spec.ts",
      "src/lib/effects/slow-effects.spec.ts",
      "src/lib/export/export.spec.ts",
      "src/lib/export/exporters.spec.ts",
      "src/lib/kept/kept-here.spec.ts",
      "src/lib/photos/gestures.spec.ts",
      "src/lib/photos/viewer-atoms.spec.ts",
      "src/lib/plugins/off-atoms.spec.ts",
      "src/lib/plugins/plugin-atoms.spec.ts",
      "src/lib/presets/presets.spec.ts",
      "src/lib/ratings/write-files.spec.ts",
      "src/lib/scopes/scope-atoms.spec.ts",
      "src/lib/settings.spec.ts",
      "src/lib/shortcuts/among-photos.spec.ts",
      "src/lib/shortcuts/keymap-atoms.spec.ts",
      "src/lib/shortcuts/keymaps.spec.ts",
      "src/lib/shortcuts/saved-shortcuts.spec.ts",
      "src/lib/shortcuts/shortcuts.spec.ts",
      "src/lib/troubleshooting/recorder.spec.ts",
      "src/lib/troubleshooting/watch-page.spec.ts",
      "src/lib/troubleshooting/watch.spec.ts",
      "src/lib/watermark/watermark-atoms.spec.ts",
      "src/lib/workspace/layout-atoms.spec.ts",
      "src/lib/workspace/ready-layouts.spec.ts",
      "src/lib/workspace/tools.spec.ts",
      "src/lib/workspace/workspace-atoms.spec.ts",
    ],
  }),
});
