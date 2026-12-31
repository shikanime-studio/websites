import type { Encoders } from "./picture-encoder";
import { BrowserWorkerRunner } from "@effect/platform-browser";
import { EncodeFailed, TooManyPixels } from "@shikanime-studio/encoders/errors";
import { Effect, Fiber, Layer, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { connectPorts } from "../testings/port";
import { PictureEncoder, pictureEncoderLayer } from "./picture-encoder";
import { encoderLayer } from "./server";

type Asked = (encoder: Encoders) => ReturnType<Encoders["avif"]>;

/** Asks an encoder in a worker that encodes with these. */
async function askEncoder(asked: Asked, encoders: Encoders) {
  const { page, worker, moved } = connectPorts();
  const server = encoderLayer(
    BrowserWorkerRunner.layerMessagePort(worker),
    encoders,
  );
  const running: Array<Fiber.Fiber<never, unknown>> = [];
  const spawn = () => {
    running.push(Effect.runFork(Layer.launch(server)));
    return page;
  };
  const answer = await PictureEncoder.pipe(
    Effect.flatMap(asked),
    Effect.result,
    Effect.provide(pictureEncoderLayer({ spawn })),
    Effect.runPromise,
  );
  await Effect.runPromise(Fiber.interruptAll(running));
  return { answer, moved };
}

const side = fc.integer({ min: 1, max: 9 });
const amount = fc.double({ min: 0, max: 1, noNaN: true });
const words = fc.uint16Array({ minLength: 1, maxLength: 9 });

const avif = fc.record({
  ...{ width: side, height: side, quality: amount },
  depth: fc.constantFrom(8 as const, 10 as const, 12 as const),
  pixels: fc.oneof(words, fc.uint8Array({ minLength: 1, maxLength: 9 })),
});
const jxl = fc.record(
  {
    ...{ width: side, height: side, distance: amount, pixels: words },
    depth: fc.constantFrom(8 as const, 10 as const, 12 as const, 16 as const),
    channels: fc.constantFrom(3 as const, 4 as const),
    chromaticities: fc.array(amount, { minLength: 8, maxLength: 8 }),
    transfer: fc.oneof(
      fc.constantFrom("srgb" as const, "pq" as const),
      fc.record({ gamma: amount }),
    ),
    peakNits: amount,
    exif: fc.option(fc.uint8Array()),
  },
  {
    requiredKeys: [
      ...(["width", "height", "distance", "pixels", "depth"] as const),
      ...(["channels", "chromaticities", "transfer"] as const),
    ],
  },
);

type Answer = Result.Result<
  Uint8Array<ArrayBuffer>,
  EncodeFailed | TooManyPixels
>;

const answers = fc.oneof(
  fc
    .uint8Array()
    .map((bytes): Answer => Result.succeed(new Uint8Array(Array.from(bytes)))),
  fc
    .string()
    .map((message): Answer => Result.fail(new EncodeFailed({ message }))),
  fc.constant<Answer>(Result.fail(new TooManyPixels())),
);

describe("pictureEncoder", () => {
  it("hands all of a picture over, and the file or the reason back", async () => {
    await fc.assert(
      fc.asyncProperty(avif, jxl, answers, async (first, second, wanted) => {
        const seen: unknown[] = [];
        const encode = (picture: unknown) => {
          seen.push(picture);
          return Effect.fromResult(wanted);
        };
        const encoders: Encoders = { avif: encode, jxl: encode };
        const one = await askEncoder((it) => it.avif(first), encoders);
        const other = await askEncoder((it) => it.jxl(second), encoders);
        expect(seen).toEqual([first, second]);
        expect([one.answer, other.answer]).toEqual([wanted, wanted]);
        // Moved and not copied: two of them may not fit in memory.
        expect(one.moved).toContain(first.pixels.buffer);
        expect(other.moved).toContain(second.pixels.buffer);
      }),
      { numRuns: 30 },
    );
  });
});
