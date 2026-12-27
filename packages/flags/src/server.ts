import type { FlagshipBinding } from "@cloudflare/flagship/server";
import type { BooleanFlag, BooleanFlags, ResolvedFlags } from "./index";
import { FlagshipServerProvider } from "@cloudflare/flagship/server";
import { OpenFeature } from "@openfeature/server-sdk";
import { Record } from "effect";

export interface ResolveFlagsOptions<Name extends string> {
  /** `env.FLAGS`; absent in tests and in Workers without the binding. */
  binding: FlagshipBinding | undefined;
  /** The app's registry, declared next to its fallbacks. */
  flags: BooleanFlags<Name>;
}

/** Declared fallbacks, in the shape the caller expects. */
export function fallbacks<Name extends string>(
  flags: BooleanFlags<Name>,
): ResolvedFlags<Name> {
  return Record.map(flags, ({ fallback }) => fallback);
}

let providerReady: Promise<void> | undefined;

/**
 * Resolve every flag once, server-side.
 *
 * The provider is memoized per isolate: the Flagship binding authenticates
 * itself, so the first request pays for setup and the rest reuse it. A failed
 * setup, a missing binding, or an evaluation error all end in the declared
 * fallbacks — a flag outage must never take a page down.
 */
export async function resolveFlags<Name extends string>({
  binding,
  flags,
}: ResolveFlagsOptions<Name>): Promise<ResolvedFlags<Name>> {
  if (!binding) {
    return fallbacks(flags);
  }
  providerReady ??= OpenFeature.setProviderAndWait(
    new FlagshipServerProvider({ binding }),
  ).catch(() => {});
  await providerReady;
  const client = OpenFeature.getClient();
  const answers = new Map(
    await Promise.all(
      Object.entries<BooleanFlag>(flags).map(async ([name, flag]) => {
        try {
          return [
            name,
            await client.getBooleanValue(flag.key, flag.fallback),
          ] as const;
        } catch {
          return [name, flag.fallback] as const;
        }
      }),
    ),
  );
  return Record.map(
    flags,
    ({ fallback }, name) => answers.get(name) ?? fallback,
  );
}
