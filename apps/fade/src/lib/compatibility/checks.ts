import type { MessageKey } from "../../i18n/messages";
import type { Feature } from "./features";
import { BuiltInModel } from "@shikanime-studio/harness";
import { NoGpu } from "@shikanime-studio/images";
import { PhotoEngine } from "@shikanime-studio/images/worker";
import { Effect } from "effect";
import { readKept } from "../ask/accounts";
import { canChooseDestination } from "../export/export";
import { canOpenFolders } from "../photos/fs";
import { listProjects } from "../projects/projects-store";
import { canWatch } from "../watch/watch";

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

/** Writes a file as a copy of a photo is written, and takes it away. */
const checkCopies = Effect.acquireUseRelease(
  Effect.tryPromise(async () => {
    const root = await navigator.storage.getDirectory();
    const name = `check-${crypto.randomUUID()}`;
    return {
      root,
      name,
      file: await root.getFileHandle(name, { create: true }),
    };
  }),
  ({ file }) =>
    Effect.tryPromise(async () => {
      const writable = await file.createWritable();
      await writable.write(Uint8Array.of(1));
      await writable.close();
      return (await file.getFile()).size === 1;
    }),
  ({ root, name }) =>
    Effect.ignore(
      Effect.tryPromise(() => root.removeEntry(name)),
      { log: true },
    ),
).pipe(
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
  folders: whether(canOpenFolders, "compat.folders.lacking"),
  watching: whether(canWatch, "compat.watching.lacking"),
  copies: checkCopies,
  projects: checkProjects,
  saving: whether(canChooseDestination, "compat.saving.lacking"),
  webp: checkWebp,
  asking: checkAsking,
};
