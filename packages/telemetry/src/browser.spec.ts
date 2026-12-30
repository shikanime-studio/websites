import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { failureOf, FailuresAddress, MostFailures } from "./browser";
import { readBrowserFailure } from "./internal/browser-failure";

const name = fc.stringMatching(/^[a-z]\w{0,9}$/);
const frame = fc.record({
  name,
  file: name.map((file) => `${file}-Dx3.js`),
  row: fc.integer({ min: 1, max: 1e6 }),
  column: fc.integer({ min: 1, max: 1e6 }),
});
type Frame = typeof frame extends fc.Arbitrary<infer F> ? F : never;

const at = ({ file, row, column }: Frame) =>
  `https://app.test/s/secret/${file}:${row}:${column}`;
const stacks = {
  Chrome: (said: string, frames: readonly Frame[]) =>
    [
      `Error: ${said}`,
      ...frames.map((f) => `    at ${f.name} (${at(f)})`),
    ].join("\n"),
  Firefox: (_: string, frames: readonly Frame[]) =>
    frames.map((f) => `${f.name}@${at(f)}`).join("\n"),
};

function errorWith(said: string, stack: string) {
  const error = new RangeError(said);
  error.stack = stack;
  return error;
}

describe("failureOf", () => {
  it.each(Object.entries(stacks))(
    "tells the kind and the places in %s, and the server takes it",
    async (_, stackOf) => {
      await fc.assert(
        fc.property(
          fc.string(),
          fc.array(frame, { minLength: 1, maxLength: 20 }),
          (said, frames) => {
            const failure = failureOf(errorWith(said, stackOf(said, frames)));
            expect(failure).toEqual({
              kind: "RangeError",
              places: frames
                .slice(0, 10)
                .map((f) => `${f.name} ${f.file}:${f.row}:${f.column}`),
            });
            expect(readBrowserFailure(JSON.stringify(failure))).toMatchObject({
              value: failure,
            });
          },
        ),
      );
    },
  );

  it("never tells what an error says, whatever it is", async () => {
    await fc.assert(
      fc.property(fc.uuid(), (secret) => {
        const error = Object.assign(new Error(`${secret}\n${secret}@x`), {
          name: `of ${secret}`,
        });
        const failure = failureOf(error);
        expect(failure?.kind).toBe("Error");
        expect(JSON.stringify(failure)).not.toContain(secret);
      }),
    );
  });

  it("gives an error with a tag by its tag, not by a name in it", () => {
    expect(failureOf({ _tag: "NameTaken", name: "Jean" })).toEqual({
      kind: "NameTaken",
      places: [],
    });
  });

  it("says where the first cause was, as React puts errors in its own", () => {
    const cause = errorWith("", "at read (https://app.test/a.js:1:2)");
    const error = errorWith("", "at react (https://app.test/b.js:3:4)");
    error.cause = cause;
    expect(failureOf(error)?.places).toEqual(["read a.js:1:2"]);
  });

  it("leaves out what can't help us", () => {
    const extension = "f@moz-extension://1/content.js:1:2";
    for (const error of [
      "text",
      null,
      undefined,
      new DOMException("stopped", "AbortError"),
      errorWith("", extension),
    ]) {
      expect(failureOf(error)).toBeNull();
    }
  });
});

describe("reportFailure", () => {
  const sendBeacon = vi.fn<(address: string, text: string) => boolean>();
  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal("navigator", { sendBeacon });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    sendBeacon.mockReset();
  });

  it("sends each error once, and never too many", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(name, { maxLength: 30 }), async (kinds) => {
        vi.resetModules();
        sendBeacon.mockReset();
        const { reportFailure } = await import("./browser");
        for (const _tag of kinds) reportFailure({ _tag });
        const expected = [...new Set(kinds)].filter(
          (kind) => kind !== "Unknown",
        );
        expect(sendBeacon.mock.calls).toEqual(
          expected
            .slice(0, MostFailures)
            .map((kind) => [
              FailuresAddress,
              JSON.stringify({ kind, places: [] }),
            ]),
        );
      }),
      { numRuns: 30 },
    );
  }, 30_000);
});
