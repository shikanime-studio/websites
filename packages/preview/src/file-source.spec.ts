import { Effect } from "effect";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { rangeReader, readShown, readText } from "./file-source";

/** A server with one file, that may not know about ranges. */
function serve(bytes: Uint8Array<ArrayBuffer>, knowsRanges: boolean) {
  vi.stubGlobal(
    "fetch",
    async (_: string, { headers }: { headers: { range: string } }) => {
      if (!knowsRanges) return new Response(bytes);
      const [, start, last] = /^bytes=(\d+)-(\d+)$/.exec(headers.range)!;
      return Number(start) >= bytes.length
        ? new Response(null, { status: 416 })
        : new Response(bytes.slice(Number(start), Number(last) + 1), {
            status: 206,
          });
    },
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const bytesOf = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());

describe("rangeReader", () => {
  it("reads the same from a server as from this device", async () => {
    await fc.assert(
      fc.property(
        fc.uint8Array({ maxLength: 40 }),
        fc.nat({ max: 50 }),
        fc.integer({ min: 1, max: 50 }),
        fc.boolean(),
        async (data, start, length, knowsRanges) => {
          const bytes = new Uint8Array(data);
          serve(bytes, knowsRanges);
          for (const source of [new Blob([bytes]), "/file"]) {
            const read = rangeReader(source)({ start, end: start + length });
            expect(await bytesOf(await Effect.runPromise(read))).toEqual(
              bytes.slice(start, start + length),
            );
          }
        },
      ),
    );
  });

  it("fails when the server refuses", async () => {
    vi.stubGlobal("fetch", async () => new Response("no", { status: 404 }));
    const read = rangeReader("/file")({ start: 0, end: 1 });
    expect(await Effect.runPromise(Effect.flip(read))).toMatchObject({
      _tag: "FileUnreadable",
    });
  });
});

describe("readShown", () => {
  it("leaves an address, and a file of the right type, as they are", async () => {
    const file = new Blob(["a"], { type: "image/png" });
    expect(await Effect.runPromise(readShown("/a", "image/png"))).toBe("/a");
    expect(await Effect.runPromise(readShown(file, "image/png"))).toBe(file);
  });

  it("tells the browser the type that only the name says", async () => {
    const shown = await Effect.runPromise(
      readShown(new Blob(["a"]), "application/pdf"),
    );
    expect(shown).toMatchObject({ type: "application/pdf", size: 1 });
  });
});

describe("readText", () => {
  it("is the start of the text, cut between characters", async () => {
    const text = fc.string({
      unit: fc.constantFrom("a", "é", "日", "😀"),
      maxLength: 12,
    });
    await fc.assert(
      fc.property(text, fc.integer({ min: 1, max: 40 }), async (all, limit) => {
        const file = new Blob([all]);
        const start = await Effect.runPromise(readText(file, limit));
        expect(all.startsWith(start.text)).toBe(true);
        expect(start.isCut).toBe(file.size > limit);
        // Less than one character is lost.
        const left = Math.min(file.size, limit) - new Blob([start.text]).size;
        expect(left).toBeGreaterThanOrEqual(0);
        expect(left).toBeLessThan(start.isCut ? 4 : 1);
      }),
    );
  });
});
