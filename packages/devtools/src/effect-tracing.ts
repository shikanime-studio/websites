import { Layer } from "effect";
import { layer } from "effect/devtools/DevTools";

declare global {
  interface ImportMetaEnv {
    readonly VITE_EFFECT_DEVTOOLS?: string;
  }
}

/**
 * Sends what Effect does to its devtools in the editor. Only when asked, with
 * `VITE_EFFECT_DEVTOOLS=true pnpm dev`: without an editor that listens, it
 * would try again every second, and log each failure. A build leaves it out.
 */
export const effectTracing: Layer.Layer<never> =
  import.meta.env.DEV && import.meta.env.VITE_EFFECT_DEVTOOLS === "true"
    ? layer()
    : Layer.empty;
