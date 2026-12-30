import { Config, ConfigProvider, Effect, Layer } from "effect";
import { layer } from "effect/devtools/DevTools";

const isAsked = Config.String("VITE_EFFECT_DEVTOOLS").pipe(
  Config.map((answer) => answer === "true"),
  Config.withDefault(false),
  (config) => config.parse(ConfigProvider.fromUnknown(import.meta.env)),
);

/**
 * Sends what Effect does to its devtools in the editor. Only when asked, with
 * `VITE_EFFECT_DEVTOOLS=true pnpm dev`: without an editor that listens, it
 * would try again every second, and log each failure. A build leaves it out.
 */
export const effectTracing: Layer.Layer<never> =
  import.meta.env.DEV && Effect.runSync(isAsked) ? layer() : Layer.empty;
