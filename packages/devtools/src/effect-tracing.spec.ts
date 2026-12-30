import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";

/** Whether tracing is on, for an app that starts with these settings. */
async function isTracing(asked: string | undefined, isDevelopment: boolean) {
  vi.resetModules();
  vi.stubEnv("DEV", isDevelopment);
  vi.stubEnv("VITE_EFFECT_DEVTOOLS", asked);
  const [{ effectTracing }, { Layer }] = await Promise.all([
    import("./effect-tracing"),
    import("effect"),
  ]);
  return effectTracing !== Layer.empty;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("effectTracing", () => {
  it("is on in development, when asked", async () => {
    expect(await isTracing("true", true)).toBe(true);
  }, 30_000);

  it("is off for any other answer, and always in a build", async () => {
    const answers = fc.option(fc.string(), { nil: undefined });
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc.tuple(
            answers.filter((answer) => answer !== "true"),
            fc.boolean(),
          ),
          fc.tuple(fc.constant("true"), fc.constant(false)),
        ),
        async ([asked, isDevelopment]) => {
          expect(await isTracing(asked, isDevelopment)).toBe(false);
        },
      ),
      { numRuns: 15 },
    );
  }, 60_000);
});
