import { Effect, Result, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyRows } from "../../output/rows-fixture";
import { encodeTiff } from "../../output/tiff";
import { readTiff } from "../../output/tiff-fixture";
import { tiffWith } from "../../testings/tiff-with-notes";
import { packetWith, putInPacket, textOfPacket } from "./packet-text";
import { changeTiffNotes, withRoom, xmpOfTiff } from "./tiff-notes";
import { changed } from "./write-marks";

const name = { namespace: "https://fade.test/", prefix: "fade", name: "edits" };
const packetOf = (text: string) => Result.getOrThrow(packetWith(name, text));

/** Shorter and longer than the room that a packet has. */
const text = fc
  .tuple(fc.string(), fc.constantFrom(0, 1, 5000))
  .map(([text, more]) => JSON.stringify(text + "x".repeat(more)));
const uint32 = fc.nat({ max: 0xffffffff });

const textOf = async (file: Blob) => {
  const packet = await Effect.runPromise(xmpOfTiff(file));
  return packet && Result.getOrThrow(textOfPacket(packet, name));
};
const write = async (file: Blob, text: string) => {
  const how = await Effect.runPromise(
    changeTiffNotes(file, (packet) => putInPacket(packet, name, text)),
  );
  return how
    ? new Blob([changed(new Uint8Array(await file.arrayBuffer()), how)])
    : file;
};
const failureOf = (bytes: Uint8Array<ArrayBuffer>) =>
  Effect.runPromise(
    Effect.match(xmpOfTiff(new Blob([bytes])), {
      onFailure: ({ _tag }) => _tag,
      onSuccess: () => null,
    }),
  );

describe("the notes of a TIFF", () => {
  it("change as often as one likes, and the picture never", async () => {
    await fc.assert(
      fc.asyncProperty(
        anyRows([8, 16, 32]),
        fc.array(text, { minLength: 1, maxLength: 4 }),
        async ({ parts, ...size }, texts) => {
          const notes = Result.getOrThrow(withRoom(packetOf("{}")));
          let file = await Effect.runPromise(
            encodeTiff({
              ...{ ...size, rows: Stream.fromIterable(parts), notes },
              ...{ profile: new Uint8Array(9), tags: [] },
            }),
          );
          const { bytes } = await readTiff(file);
          for (const text of texts) {
            file = await write(file, text);
            expect(await textOf(file)).toBe(text);
            expect((await readTiff(file)).bytes).toEqual(bytes);
          }
        },
      ),
    );
  });

  it("change in a file that another app laid out", async () => {
    await fc.assert(
      fc.asyncProperty(text, text, fc.boolean(), async (a, b, isLittle) => {
        const file = new Blob([tiffWith(packetOf(a), { isLittle })]);
        expect(await textOf(await write(file, b))).toBe(b);
      }),
    );
  });

  it("are none in a TIFF without them", async () => {
    await fc.assert(
      fc.asyncProperty(uint32, async (value) => {
        const file = tiffWith(new Uint8Array(), { tag: 256, value });
        expect(await failureOf(file)).toBeNull();
      }),
    );
  });

  it("are refused where they are not what they say", async () => {
    await fc.assert(
      fc.asyncProperty(
        ...[text, uint32, uint32, fc.nat({ max: 0xffff })],
        async (json, count, value, type) => {
          const packet = packetOf(json);
          const file = tiffWith(packet, { count, value, type });
          fc.pre(![1, 7].includes(type) || count + value > file.length);
          expect(await failureOf(file)).toBe("NotesDamaged");
        },
      ),
    );
  });

  it("never fail with an error of their own, whatever the damage", async () => {
    const changes = fc.array(fc.tuple(fc.nat(), fc.nat({ max: 255 })));
    await fc.assert(
      fc.asyncProperty(text, changes, fc.nat(), async (json, bad, cut) => {
        const file = tiffWith(packetOf(json));
        for (const [at, value] of bad) file[at % file.length] = value;
        const part = file.slice(0, file.length - (cut % file.length));
        for (const bytes of [file, part]) {
          expect([null, "NotesDamaged"]).toContain(await failureOf(bytes));
        }
      }),
    );
  });
});
