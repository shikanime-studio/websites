import type { Blemish } from "@shikanime-studio/people";
import type { Layer as Layers } from "effect";
import type { WorkerRunner } from "effect/workers";
import * as WorkerService from "@shikanime-studio/std/worker-service";
import { Effect, Layer } from "effect";
import { tiltOf } from "../crop/tilt";
import { wallsOf } from "../crop/walls";
import { pictureOf } from "../retouch/picture";
import { digestOf, findingsOf } from "./findings";
import { sortShoot } from "./shoot";
import { LookFailed, ShootJudgeRpcs } from "./shoot-judge-rpcs";

/** The colors of a picture in a file. */
async function readPicture(file: Blob): Promise<Blemish.Picture> {
  const bitmap = await createImageBitmap(file);
  try {
    return pictureOf(bitmap);
  } finally {
    bitmap.close();
  }
}

const failed = (cause: unknown) => new LookFailed({ message: String(cause) });

/** Answers requests, with something that reads the colors of a picture. */
export const shootJudgeLayer = (
  runner?: Layers.Layer<WorkerRunner.WorkerRunnerPlatform>,
  read: typeof readPicture = readPicture,
) =>
  WorkerService.layer(ShootJudgeRpcs, runner).pipe(
    Layer.provide(
      ShootJudgeRpcs.toLayer({
        look: ({ picture, file, outlines }) =>
          Effect.gen(function* () {
            const colors = yield* Effect.tryPromise(() => read(picture));
            const digest = yield* digestOf(file);
            const people = outlines && { outlines };
            return yield* Effect.try({
              try: () => findingsOf(colors, people, digest),
              catch: failed,
            });
          }).pipe(Effect.mapError(failed)),
        tilt: ({ picture, limits }) =>
          Effect.sync(() => tiltOf(picture, limits)),
        walls: ({ picture, limits }) =>
          Effect.sync(() => wallsOf(picture, limits)),
        sort: ({ shoot }) => Effect.sync(() => sortShoot(shoot)),
      }),
    ),
  );
