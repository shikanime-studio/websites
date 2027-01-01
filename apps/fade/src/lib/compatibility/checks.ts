import type { MessageKey } from "../../i18n/messages";
import type { Feature } from "./features";
import { BuiltInModel } from "@shikanime-studio/harness";
import { canCompute, NoGpu } from "@shikanime-studio/images";
import { PhotoEngine } from "@shikanime-studio/images/worker";
import { contentsOf, layerBrowser, Vfs } from "@shikanime-studio/vfs";
import { Effect } from "effect";
import { readKept } from "../ask/accounts";
import { canChooseDestination } from "../export/export";
import { canOpenFolders } from "../photos/fs";
import { listProjects } from "../projects/projects-store";

/**
 * Tries each feature the way Fade uses it. What a browser says of itself is not
 * enough: one can have WebGPU and refuse the graphics card, or have a storage
 * that takes nothing in a private window.
 */

export type Finding =
  | {
      readonly isWorking: true;
      /** The most pixels along a side of a photo. */
      readonly largestSide?: number;
    }
  | {
      readonly isWorking: false;
      /** What to do about it. */
      readonly advice: MessageKey;
    };

const works: Finding = { isWorking: true };
const lacks = (advice: MessageKey): Finding => ({ isWorking: false, advice });

const whether = (test: () => boolean, advice: MessageKey) =>
  Effect.sync(() => (test() ? works : lacks(advice)));

/** Starts the engine that then draws the photos, so it is no work twice. */
const checkEdits = Effect.gen(function* () {
  const engine = yield* PhotoEngine;
  const { largestSide } = yield* engine.gpu;
  return { isWorking: true, largestSide } satisfies Finding;
}).pipe(
  Effect.catch((error) =>
    Effect.succeed(
      lacks(
        !(error instanceof NoGpu)
          ? "compat.edits.failed"
          : error.isRefused
            ? "compat.edits.refused"
            : "compat.edits.missing",
      ),
    ),
  ),
);

/** Effects that compute are not drawn with WebGL, which the rest is. */
const checkEffects = Effect.gen(function* () {
  const engine = yield* PhotoEngine;
  const { graphics } = yield* engine.gpu;
  return canCompute(graphics);
}).pipe(
  Effect.orElseSucceed(() => false),
  Effect.map((canDraw) => (canDraw ? works : lacks("compat.effects.lacking"))),
);

/** Writes a file where copies of photos go, and takes it away. */
const checkCopies = Effect.gen(function* () {
  const vfs = yield* Vfs;
  const { id } = yield* Effect.acquireRelease(
    vfs.create({
      ...{ folder: vfs.root, name: `check-${crypto.randomUUID()}` },
      ...contentsOf(new Blob([Uint8Array.of(1)])),
    }),
    (file) => Effect.ignore(vfs.remove(file.id), { log: true }),
  );
  return (yield* vfs.file(id)).size === 1;
}).pipe(
  Effect.scoped,
  Effect.provide(layerBrowser("checks")),
  Effect.tapError((error) => Effect.logWarning("No copies here", error)),
  Effect.orElseSucceed(() => false),
  Effect.map((isKept) => (isKept ? works : lacks("compat.copies.lacking"))),
);

const checkProjects = listProjects.pipe(
  Effect.as(works),
  Effect.tapError((error) => Effect.logWarning("No projects here", error)),
  Effect.orElseSucceed(() => lacks("compat.projects.lacking")),
);

/** A browser that can't write a format makes a PNG instead. */
const checkWebp = Effect.tryPromise(async () => {
  const canvas = new OffscreenCanvas(1, 1);
  canvas.getContext("2d");
  const { type } = await canvas.convertToBlob({ type: "image/webp" });
  return type === "image/webp";
}).pipe(
  Effect.orElseSucceed(() => false),
  Effect.map((isWebp) => (isWebp ? works : lacks("compat.webp.lacking"))),
);

/** A key counts, and so does a model that is still to be downloaded. */
const checkAsking = Effect.all([
  BuiltInModel.availability({ languages: ["en"] }),
  readKept,
]).pipe(
  Effect.map(([state, kept]) =>
    state === "unavailable" && kept.accounts.length === 0
      ? lacks("compat.asking.lacking")
      : works,
  ),
);

export const checks: Readonly<
  Record<Feature, Effect.Effect<Finding, never, PhotoEngine>>
> = {
  edits: checkEdits,
  effects: checkEffects,
  folders: whether(canOpenFolders, "compat.folders.lacking"),
  copies: checkCopies,
  projects: checkProjects,
  saving: whether(canChooseDestination, "compat.saving.lacking"),
  webp: checkWebp,
  asking: checkAsking,
};
