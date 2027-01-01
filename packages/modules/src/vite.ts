import type { Plugin } from "vite";
import { sealedScript } from "@shikanime-studio/effects/vite";

/** For apps that run modules. The page loads it when it needs it. */
export const sealedModules = (): Plugin =>
  sealedScript({
    name: "sealed-modules",
    entry: new URL("sealed/worker.ts", import.meta.url),
  });
