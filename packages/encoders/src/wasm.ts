import type { EncodeFailed, TooManyPixels } from "./errors";
import { Effect } from "effect";
import { failedWith } from "./errors";

const compile = async (url: string): Promise<WebAssembly.Module> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return WebAssembly.compile(await response.arrayBuffer());
};

/**
 * Gets a program, and keeps it for the next photo. One that did not arrive is
 * asked for again.
 */
export function compiledOnce(
  url: string,
): Effect.Effect<WebAssembly.Module, EncodeFailed | TooManyPixels> {
  let known: WebAssembly.Module | undefined;
  return Effect.suspend(() =>
    known
      ? Effect.succeed(known)
      : Effect.tryPromise({
          try: async () => (known = await compile(url)),
          catch: failedWith,
        }),
  );
}
