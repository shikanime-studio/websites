// This package lints itself, and a self-import resolves only because pnpm links
// the workspace package into its own node_modules. That link is an install-time
// artifact: in a clean CI checkout it may be absent, the import then fails, and
// ESLint silently falls back to the preset's defaults — which is a confusing way
// to lose a rule. Importing the source directly keeps the check honest without
// depending on how the install was laid out.
import { defineConfig } from "./src/index.ts";

export default defineConfig({ manifest: "library" });
