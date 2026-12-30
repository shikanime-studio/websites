import type { Config, Redacted } from "effect";
import { ConfigProvider, Effect } from "effect";

/** Something an app is told where it runs. It is read when it is needed. */
export type Setting<A> = Effect.Effect<A, Config.ConfigError>;

/** A setting that nobody may see: a log only says that there is one. */
export type Secret = Setting<Redacted.Redacted>;

/**
 * Reads settings from what holds them: `env` of a Worker, or `import.meta.env`
 * of a page. A setting that is empty is not there, and what is missing or wrong
 * is a `ConfigError` with its name.
 */
export const from = (source: object) => {
  const provider = ConfigProvider.fromUnknown(source);
  return <A>(setting: Config.Config<A>): Setting<A> =>
    Effect.provideService(setting, ConfigProvider.ConfigProvider, provider);
};
