import type { createThumbnail } from "../engine/thumbnail";
import { BrowserWorkerRunner } from "@effect/platform-browser";
import { Effect, Fiber, Layer, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ModelTagId } from "../codec/exif/exif";
import { UnreadablePhoto } from "../errors";
import { buildTiff } from "../testings/exif";
import { connectPorts } from "../testings/port";
import { PhotoReader } from "./photo-reader";
import { readerLayer } from "./server";

/** Asks a reader in a worker that makes thumbnails this way. */
async function askReader<A, E>(
  asked: (reader: typeof PhotoReader.Service) => Effect.Effect<A, E>,
  thumbnail?: typeof createThumbnail,
) {
  const { page, worker } = connectPorts();
  const server = readerLayer(
    BrowserWorkerRunner.layerMessagePort(worker),
    thumbnail,
  );
  const running: Array<Fiber.Fiber<never, unknown>> = [];
  const spawn = () => {
    running.push(Effect.runFork(Layer.launch(server)));
    return page;
  };
  const answer = await PhotoReader.pipe(
    Effect.flatMap(asked),
    Effect.provide(PhotoReader.layer(spawn)),
    Effect.runPromise,
  );
  await Effect.runPromise(Fiber.interruptAll(running));
  return answer;
}

const mimeType = "image/tiff";
const photoBy = (model: string) => {
  const entries = [{ tag: ModelTagId, value: model }];
  const bytes = buildTiff({ littleEndian: true, entries });
  return { file: new File([bytes], "photo.tiff"), mimeType };
};

const models = fc.array(
  fc
    .string({ unit: "grapheme-ascii", minLength: 1 })
    .map((value) => value.trim())
    .filter((value) => value !== ""),
  { minLength: 1, maxLength: 10 },
);

describe("photoReader", () => {
  it("answers many questions at once, each with its own answer", async () => {
    await fc.assert(
      fc.asyncProperty(models, async (all) => {
        const answers = await askReader((reader) =>
          Effect.forEach(all, (model) => reader.exif(photoBy(model)), {
            concurrency: "unbounded",
          }),
        );
        expect(answers).toEqual(
          all.map((value) => [{ tagId: ModelTagId, value }]),
        );
      }),
      { numRuns: 20 },
    );
  });

  it("makes a thumbnail as large as asked, or says why it can't", async () => {
    const asked = fc.record({ longEdge: fc.nat(), isBroken: fc.boolean() });
    await fc.assert(
      fc.asyncProperty(asked, async ({ longEdge, isBroken }) => {
        const broken = new UnreadablePhoto({ message: "broken" });
        const answer = await askReader(
          (reader) => Effect.result(reader.thumbnail(photoBy("X"), longEdge)),
          (source, wanted) =>
            isBroken
              ? Effect.fail(broken)
              : Effect.succeed(new Blob([`${source.mimeType} ${wanted}`])),
        );
        if (isBroken) {
          expect(answer).toEqual(Result.fail(broken));
          return;
        }
        const made = await Result.getOrThrow(answer).text();
        expect(made).toBe(`${mimeType} ${longEdge}`);
      }),
      { numRuns: 20 },
    );
  });
});
