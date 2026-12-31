// @vitest-environment node
import { unzipped } from "@shikanime-studio/std/unzipped";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { zipOf } from "./zip";

const chunks = fc.array(fc.uint8Array({ maxLength: 40 }), { maxLength: 5 });
const name = fc.oneof(
  fc.constantFrom("a.jpg", "a (2).jpg", "写真.raf", ".hidden", "none"),
  fc.stringMatching(/^[a-z]{1,8}\.[a-z]{3}$/),
);

const streamOf = (parts: readonly Uint8Array[]) =>
  new ReadableStream<Uint8Array>({
    start(controller) {
      for (const part of parts) controller.enqueue(part);
      controller.close();
    },
  });

const joined = (parts: readonly Uint8Array[]) =>
  parts.flatMap((part) => [...part]);

describe("a zip of files", () => {
  it("has each of them, whole, in order and under a name of its own", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.record({ name, chunks: fc.option(chunks) })),
        async (files) => {
          const zip = zipOf(
            files.map(({ name, chunks }) => ({
              name,
              open: () => Promise.resolve(chunks && streamOf(chunks)),
            })),
          );
          const bytes = new Uint8Array(await new Response(zip).arrayBuffer());
          const there = files.flatMap(({ name, chunks }) =>
            chunks ? [{ name, bytes: joined(chunks) }] : [],
          );
          const unpacked = [...unzipped(bytes)];
          expect(unpacked.map(([, held]) => [...held])).toEqual(
            there.map(({ bytes }) => bytes),
          );
          // The first of a name keeps it.
          for (const [at, [name]] of unpacked.entries()) {
            const asked = there[at]?.name ?? "";
            const isFirst = !unpacked.slice(0, at).some(([n]) => n === asked);
            if (isFirst) expect(name).toBe(asked);
          }
        },
      ),
    );
  });

  it("reads no further than it is taken", async () => {
    let read = 0;
    const endless = new ReadableStream<Uint8Array>(
      {
        pull(controller) {
          read += 1;
          controller.enqueue(new Uint8Array(10));
        },
      },
      { highWaterMark: 0 },
    );
    const reader = zipOf([
      { name: "endless", open: () => Promise.resolve(endless) },
    ]).getReader();
    const { value = new Uint8Array() } = await reader.read();
    expect(new TextDecoder().decode(value.slice(0, 2))).toBe("PK");
    await reader.cancel();
    expect(read).toBeLessThan(5);
  });
});
