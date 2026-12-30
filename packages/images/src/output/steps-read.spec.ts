import { Effect, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { stepsPacket } from "./steps-packet";
import { readSteps } from "./steps-read";

const read = (file: Blob) =>
  Effect.runPromise(Effect.result(readSteps(file))).then((result) =>
    Result.match(result, {
      onFailure: ({ _tag }) => _tag,
      onSuccess: (steps) => ({ steps }),
    }),
  );

interface Entry {
  readonly tag: number;
  readonly type: number;
  readonly count: number;
  readonly value: number;
}

/** A TIFF with a packet, and then a directory with these entries. */
function tiff(
  packet: Uint8Array<ArrayBuffer>,
  entries: readonly Entry[],
  isLittle = false,
): Uint8Array<ArrayBuffer> {
  const start = 8 + packet.length;
  const bytes = new Uint8Array(start + 2 + entries.length * 12 + 4);
  const view = new DataView(bytes.buffer);
  view.setUint16(0, isLittle ? 0x4949 : 0x4d4d);
  view.setUint16(2, 42, isLittle);
  view.setUint32(4, start, isLittle);
  bytes.set(packet, 8);
  view.setUint16(start, entries.length, isLittle);
  for (const [i, { tag, type, count, value }] of entries.entries()) {
    const at = start + 2 + i * 12;
    view.setUint16(at, tag, isLittle);
    view.setUint16(at + 2, type, isLittle);
    view.setUint32(at + 4, count, isLittle);
    view.setUint32(at + 8, value, isLittle);
  }
  return bytes;
}

const packetEntry = (packet: Uint8Array): Entry => ({
  ...{ tag: 700, type: 1, count: packet.length, value: 8 },
});
const steps = fc.json();
const uint32 = fc.nat({ max: 0xffffffff });

describe("readSteps", () => {
  it("gives back what was written, in either byte order", async () => {
    await fc.assert(
      fc.asyncProperty(steps, fc.boolean(), async (json, isLittle) => {
        const packet = stepsPacket(json);
        const file = tiff(packet, [packetEntry(packet)], isLittle);
        const answer = await read(new Blob([file]));
        const found = typeof answer === "string" ? answer : answer.steps;
        expect(JSON.parse(found)).toEqual(JSON.parse(json));
      }),
    );
  });

  it("says that there are none in a file without them", async () => {
    const other = { tag: 256, type: 3, count: 1, value: 1 };
    await fc.assert(
      fc.asyncProperty(fc.uint8Array({ maxLength: 64 }), async (bytes) => {
        const text = new Uint8Array([0x20, ...bytes]);
        expect(await read(new Blob([text]))).toBe("StepsMissing");
        const file = tiff(new Uint8Array(bytes), [other]);
        expect(await read(new Blob([file]))).toBe("StepsMissing");
      }),
    );
  });

  it("refuses a packet that is not where or what it says", async () => {
    await fc.assert(
      fc.asyncProperty(
        ...[steps, uint32, uint32, fc.nat({ max: 0xffff })],
        async (json, count, value, type) => {
          const packet = stepsPacket(json);
          const { length } = packet;
          fc.pre(count !== length || value !== 8 || ![1, 7].includes(type));
          // Less of the room at the end is still a whole packet.
          fc.pre(count + value > 8 + length || value > 8);
          const file = tiff(packet, [{ tag: 700, type, count, value }]);
          expect(await read(new Blob([file]))).toBe("StepsDamaged");
        },
      ),
    );
  });

  it("answers for any damage, and never with an error of its own", async () => {
    const changes = fc.array(fc.tuple(fc.nat(), fc.nat({ max: 255 })), {
      minLength: 1,
    });
    await fc.assert(
      fc.asyncProperty(
        ...[steps, changes, fc.nat()],
        async (json, changed, cut) => {
          const packet = stepsPacket(json);
          const file = tiff(packet, [packetEntry(packet)]);
          for (const [at, value] of changed) file[at % file.length] = value;
          const answer = await read(new Blob([file]));
          if (typeof answer === "string") {
            expect(["StepsMissing", "StepsDamaged"]).toContain(answer);
          }
          // The directory comes last, so a file that was cut has none.
          const short = tiff(packet, [packetEntry(packet)]);
          const part = short.slice(0, cut % (short.length - 4));
          expect(["StepsMissing", "StepsDamaged"]).toContain(
            await read(new Blob([part])),
          );
        },
      ),
    );
  });
});
