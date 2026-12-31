// @vitest-environment node
import { Buffer } from "node:buffer";
import { fileURLToPath } from "node:url";
import { Duration, Schema } from "effect";
import * as fc from "fast-check";
import { build } from "vite";
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => void vi.unstubAllEnvs());

const config = fileURLToPath(new URL("config.ts", import.meta.url));
const Built = Schema.Struct({
  PAGE_POLICY: Schema.Struct({ binKeptFor: Schema.Duration }),
});

/** How long the bin keeps things, for what is built for this side. */
async function binKeptFor(side: "page" | "worker") {
  const made = await build({
    configFile: false,
    logLevel: "silent",
    ssr: { noExternal: true },
    build: {
      write: false,
      ssr: side === "worker",
      rolldownOptions: { input: config, preserveEntrySignatures: "strict" },
    },
  });
  if (!("output" in made)) throw new Error("There is not one build");
  const { code } = made.output[0];
  const url = `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
  const built: unknown = await import(/* @vite-ignore */ url);
  return Schema.decodeUnknownSync(Built)(built).PAGE_POLICY.binKeptFor;
}

// Else the Worker would erase what the page still offers to bring back.
it("has the bin keep things as long as the page says", async () => {
  await fc.assert(
    fc.asyncProperty(fc.integer({ min: 1, max: 365 }), async (days) => {
      vi.stubEnv("VITE_BIN_KEPT_FOR", `${String(days)} days`);
      const [page, worker] = await Promise.all([
        binKeptFor("page"),
        binKeptFor("worker"),
      ]);
      expect(Duration.toDays(page)).toBe(days);
      expect(Duration.toDays(worker)).toBe(days);
    }),
    { numRuns: 3 },
  );
}, 60_000);
