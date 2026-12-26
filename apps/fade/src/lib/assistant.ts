/* eslint-disable unicorn/throw-new-error -- this declares a class, nothing is thrown */
import type {
  Reply,
  Request,
  ToolInput,
  ToolName,
} from "@shikanime-studio/fade-mcp";
import type { ExifTagEntry } from "@shikanime-studio/images";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Layer, Step } from "./edit-graph";
import type { PhotoEdits } from "./edits";
import type { FileItem } from "./fs";
import { MostPhotos, PreviewLongEdge, tools } from "@shikanime-studio/fade-mcp";
import {
  DateTimeOriginalTagId,
  ExposureTimeTagId,
  FNumberTagId,
  FocalLengthTagId,
  framingOf,
  ISOTagId,
  LensModelTagId,
  MakeTagId,
  ModelTagId,
} from "@shikanime-studio/images";
import { Effect, Schema } from "effect";
import { Base64 } from "effect/encoding";
import { getResult } from "effect/reactivity/AtomRegistry";
import { drawnGraph, isSplit } from "./edit-graph";
import { createEdits, globalLayer, history, systemStamp } from "./edits";
import { activeEditsAtom } from "./edits-atoms";
import { EditsStore, photoKey } from "./edits-store";
import { galleryActionAtom, galleryViewAtom } from "./gallery-atoms";
import { exifAtom, openPhotoAtom } from "./photo-atoms";
import { plugins } from "./plugins";
import { builtinPresets, presetsAtom } from "./presets";
import { directoryHandleAtom, waitingFolderAtom } from "./ui-atoms";

/** What Fade answers an assistant. Nothing here changes a photo or its edits. */

/** Why Fade cannot do what was asked, said so that an assistant can go on. */
class CannotDo extends Schema.TaggedError<CannotDo>()("CannotDo", {
  message: Schema.String,
}) {}

const cannot = (message: string) => new CannotDo({ message });

type Answered = Omit<Extract<Reply, { _tag: "answer" }>, "_tag">;

const galleryOf = Effect.fnUntraced(function* (registry: AtomRegistry) {
  const view = yield* getResult(registry, galleryViewAtom).pipe(
    Effect.mapError(() => cannot("The folder could not be read.")),
  );
  const folder = registry.get(directoryHandleAtom);
  if (!folder) {
    return yield* cannot(
      registry.get(waitingFolderAtom)
        ? "The browser wants to ask before it reads the folder again. Ask the user to press Reopen folder in Fade."
        : "No folder is open. Ask the user to press Open Folder in Fade.",
    );
  }
  return { ...view, folder: folder.name };
});

/** What an assistant calls a file. Only this knows what it is made from. */
const idOf = ({ handle }: FileItem) => handle.name;

const isPhoto = ({ mimeType }: FileItem) =>
  mimeType?.startsWith("image/") ?? false;

const photoOf = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  id: string,
) {
  const gallery = yield* galleryOf(registry);
  const index = gallery.files.findIndex((file) => idOf(file) === id);
  const item = gallery.files[index];
  if (!item) {
    return yield* cannot(
      `${gallery.folder} has no photo ${id}. Use an id from list_photos.`,
    );
  }
  if (!isPhoto(item)) return yield* cannot(`${id} is not a photo.`);
  return { item, index, isShown: index === gallery.selectedIndex };
});

/** The edits of a photo, whether it is on screen or not; `null` without any. */
const editsOf = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  { handle }: FileItem,
) {
  const file = yield* Effect.tryPromise(() => handle.getFile()).pipe(
    Effect.mapError(() => cannot(`${handle.name} can no longer be read.`)),
  );
  const key = photoKey(file);
  const active = registry.get(activeEditsAtom);
  if (active?.key === key) return active.edits;
  const { load } = yield* EditsStore;
  const stored = yield* load(key).pipe(
    Effect.mapError(() => cannot("The saved edits could not be read.")),
  );
  return stored.valueOrUndefined ?? null;
});

const isEdited = (edits: PhotoEdits | null) =>
  edits !== null && (edits.versions.length > 1 || edits.forks.length > 1);

/** Leaves out all that is not named here, such as where a photo was taken. */
const CameraTags: ReadonlyArray<readonly [string, number]> = [
  ["make", MakeTagId],
  ["model", ModelTagId],
  ["lens", LensModelTagId],
  ["iso", ISOTagId],
  ["aperture", FNumberTagId],
  ["exposureSeconds", ExposureTimeTagId],
  ["focalLengthMm", FocalLengthTagId],
  ["takenAt", DateTimeOriginalTagId],
];

export const cameraOf = (tags: readonly ExifTagEntry[]) =>
  Object.fromEntries(
    CameraTags.flatMap(([name, id]) => {
      const value = tags.find(({ tagId }) => tagId === id)?.value;
      return typeof value === "string" || Number.isFinite(value)
        ? [[name, value]]
        : [];
    }),
  );

type LayerOutline = Omit<Layer, "mask" | "spots"> & {
  readonly mask: object;
  readonly healedSpots?: number;
};
type StepOutline =
  | LayerOutline
  | (Omit<Extract<Step, { branches: unknown }>, "branches"> & {
      readonly branches: ReadonlyArray<{
        readonly id: string;
        readonly steps: readonly StepOutline[];
      }>;
    });

/** A step without the hundreds of points that a brush went through. */
export function outlineOf(step: Step): StepOutline {
  if (isSplit(step)) {
    const branches = step.branches.map(({ id, steps }) => ({
      id,
      steps: steps.map(outlineOf),
    }));
    return { ...step, branches };
  }
  const { mask, spots, ...layer } = step;
  return {
    ...layer,
    mask:
      mask.kind === "brush" ? { ...mask, strokes: mask.strokes.length } : mask,
    ...(spots && { healedSpots: spots.length }),
  };
}

/** Shares of all pixels, by how bright they are, to judge the exposure by. */
export function tonesOf(pixels: Uint8ClampedArray) {
  const levels = Array.from<number>({ length: 256 }).fill(0);
  for (let i = 0; i < pixels.length; i += 4) {
    const luma =
      0.2126 * pixels[i]! + 0.7152 * pixels[i + 1]! + 0.0722 * pixels[i + 2]!;
    levels[Math.round(luma)]! += 1;
  }
  const count = Math.max(1, pixels.length / 4);
  const share = (from: number, to: number) => {
    const sum = levels.slice(from, to).reduce((all, level) => all + level, 0);
    return Number((sum / count).toFixed(3));
  };
  return {
    black: share(0, 3),
    shadows: share(3, 64),
    midtones: share(64, 192),
    highlights: share(192, 253),
    white: share(253, 256),
  };
}

const jpegOf = (bitmap: ImageBitmap) =>
  Effect.promise(async () => {
    const { width, height } = bitmap;
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d")!;
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    const { data } = context.getImageData(0, 0, width, height);
    const file = await canvas.convertToBlob({
      type: "image/jpeg",
      quality: 0.85,
    });
    const bytes = new Uint8Array(await file.arrayBuffer());
    return {
      ...{ width, height, tones: tonesOf(data) },
      image: { data: Base64.encode(bytes), mimeType: file.type },
    };
  });

const stackOf = Effect.fnUntraced(function* (
  edits: PhotoEdits | null,
  id: string | undefined,
) {
  if (id === undefined) return edits?.draft ?? [globalLayer];
  const version = edits?.versions.find((one) => one.id === id);
  if (!version) {
    return yield* cannot(
      `This photo has no version ${id}. Use an id from get_photo.`,
    );
  }
  return version.stack;
});

type Answers = {
  readonly [Name in ToolName]: (
    input: ToolInput<Name>,
    registry: AtomRegistry,
  ) => Effect.Effect<Answered, CannotDo, EditsStore>;
};

const answers: Answers = {
  list_photos: Effect.fnUntraced(function* (
    { offset = 0, limit = MostPhotos },
    registry,
  ) {
    const { files, folder, selectedIndex } = yield* galleryOf(registry);
    const photos = yield* Effect.forEach(
      files.slice(offset, offset + limit),
      Effect.fnUntraced(function* (item, i) {
        const edits = isPhoto(item)
          ? yield* editsOf(registry, item).pipe(
              Effect.orElseSucceed(() => null),
            )
          : null;
        return {
          id: idOf(item),
          name: item.handle.name,
          type: item.mimeType ?? "unknown",
          alsoHas: item.sidecars.map(({ handle }) => handle.name),
          isEdited: isEdited(edits),
          isOnScreen: offset + i === selectedIndex,
        };
      }),
      { concurrency: 8 },
    );
    return { value: { folder, total: files.length, offset, photos } };
  }),

  get_photo: Effect.fnUntraced(function* ({ photo }, registry) {
    const { item, isShown } = yield* photoOf(registry, photo);
    const edits = yield* editsOf(registry, item);
    const tags = yield* getResult(registry, exifAtom(item)).pipe(
      Effect.orElseSucceed((): readonly ExifTagEntry[] => []),
    );
    const { draft, versions, forks, fork } = edits ?? {
      // Never saved, so its ids would be others the next time.
      ...createEdits(systemStamp),
      versions: [],
      forks: [],
    };
    return {
      value: {
        photo,
        name: item.handle.name,
        type: item.mimeType,
        isOnScreen: isShown,
        isEdited: isEdited(edits),
        camera: cameraOf(tags),
        steps: draft.map(outlineOf),
        versions:
          edits && versions.length > 0
            ? history(edits).map(({ id, label, createdAt }) => ({
                ...{ id, label },
                at: new Date(createdAt).toISOString(),
              }))
            : [],
        forks: forks.map(({ id, name, head }) => ({
          ...{ id, name, version: head },
          isCurrent: id === fork,
        })),
      },
    };
  }),

  view_photo: Effect.fnUntraced(function* (
    { photo, version, longEdge = PreviewLongEdge, area },
    registry,
  ) {
    const { item } = yield* photoOf(registry, photo);
    const stack = yield* stackOf(yield* editsOf(registry, item), version);
    const overlays = drawnGraph(stack);
    const drawn = yield* Effect.gen(function* () {
      const { photo: open } = yield* getResult(registry, openPhotoAtom(item));
      const { size } = framingOf(overlays, plugins, open);
      const full = area && {
        width: Math.max(1, area.width * size.width),
        height: Math.max(1, area.height * size.height),
      };
      // A small part is shown at full size, and not made up beyond that.
      const scale =
        full && Math.min(1, longEdge / Math.max(full.width, full.height));
      const { bitmap } = yield* open.render({
        overlays,
        options: {
          longEdge,
          view:
            area && scale
              ? {
                  scale,
                  left: area.left * size.width * scale,
                  top: area.top * size.height * scale,
                  width: full!.width * scale,
                  height: full!.height * scale,
                }
              : undefined,
        },
      });
      return { ...(yield* jpegOf(bitmap)), full: size };
    }).pipe(
      Effect.tapError((error) =>
        Effect.logError("Could not draw for the assistant:", error),
      ),
      Effect.mapError(({ _tag }) =>
        cannot(
          _tag === "NoGpu"
            ? "This browser has no WebGPU, which Fade needs to draw a photo."
            : `${photo} could not be drawn.`,
        ),
      ),
    );
    const { image, width, height, tones, full } = drawn;
    return {
      value: { photo, preview: { width, height }, fullSize: full, tones },
      image,
    };
  }),

  list_modules: (_, registry) =>
    Effect.sync(() => ({
      value: {
        modules: plugins.map(({ id, label, hint, kind, params }) => ({
          ...{ id, label, hint },
          // These are of the whole photo, and only the first overlay has them.
          onlyGlobal: kind === "frame" || kind === "lens",
          settings: Object.entries(params).map(
            ([name, { label, min, max, step, default: normal }]) => ({
              ...{ id: name, label, min, max, step },
              default: normal,
            }),
          ),
        })),
        presets: [...builtinPresets, ...registry.get(presetsAtom)],
      },
    })),

  show_photo: Effect.fnUntraced(function* ({ photo }, registry) {
    const { index } = yield* photoOf(registry, photo);
    registry.set(galleryActionAtom, { _tag: "select", index });
    return { value: { photo, isOnScreen: true } };
  }),
};

const isTool = (name: string): name is ToolName => Object.hasOwn(tools, name);

const run = <Name extends ToolName>(
  name: Name,
  input: unknown,
  registry: AtomRegistry,
) =>
  // The other side checks as well, but may be another version of itself.
  Schema.decodeUnknownEffect(
    tools[name].input as Schema.Codec<ToolInput<Name>>,
  )(input).pipe(
    Effect.mapError(({ message }) => cannot(message)),
    Effect.flatMap((read) => answers[name](read, registry)),
  );

/** Answer one request. Whatever goes wrong is an answer too. */
export const answerAssistant = (
  { tool, input }: Request,
  registry: AtomRegistry,
): Effect.Effect<Reply, never, EditsStore> =>
  (isTool(tool)
    ? run(tool, input, registry)
    : Effect.fail(cannot(`Fade has no tool named ${tool}. Reload Fade.`))
  ).pipe(
    Effect.map((answer): Reply => ({ _tag: "answer", ...answer })),
    Effect.catch(({ message }) =>
      Effect.succeed<Reply>({ _tag: "failure", message }),
    ),
    Effect.catchDefect((defect) =>
      Effect.as(Effect.logError("Could not answer the assistant:", defect), {
        _tag: "failure" as const,
        message: "Something went wrong in Fade.",
      }),
    ),
  );
