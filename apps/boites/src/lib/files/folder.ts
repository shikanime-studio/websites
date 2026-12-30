import type { Near } from "@shikanime-studio/vfs";
import { NaturalOrder } from "@shikanime-studio/std";
import { FileSchema, FolderSchema, NotFound } from "@shikanime-studio/vfs";
import { Effect, Order, Schema } from "effect";
import { wayOf } from "./addresses";

/** A file of a folder. One that waits is only on this device. */
const ShownFileSchema = Schema.Struct({
  ...FileSchema.fields,
  /** What Boites calls it, when that is not its id: it waited here before. */
  there: Schema.optional(Schema.String),
});
export type ShownFile = typeof ShownFileSchema.Type;

const ShownFolderSchema = Schema.Struct({
  ...FolderSchema.fields,
  there: Schema.optional(Schema.String),
});
export type ShownFolder = typeof ShownFolderSchema.Type;
export type Shown = ShownFile | ShownFolder;

export const FolderContentsSchema = Schema.Struct({
  entries: Schema.Array(Schema.Union([ShownFileSchema, ShownFolderSchema])),
  /** From the top to this one. */
  path: Schema.Array(FolderSchema),
});
export type Folder = typeof FolderContentsSchema.Type;

const byName = Order.mapInput(
  NaturalOrder.natural,
  ({ name }: { readonly name: string }) => name,
);

/**
 * What is in a folder, by the ids on the way to it. Each is looked for in the
 * one before, so that all are remembered.
 */
export const readFolder = Effect.fnUntraced(function* (
  { vfs, real: realIds }: Pick<Near, "real" | "vfs">,
  path: string,
) {
  const ids = wayOf(path);
  const lists = yield* Effect.forEach([vfs.root, ...ids], vfs.list, {
    concurrency: "unbounded",
  });
  const real = yield* realIds;
  const folders = yield* Effect.forEach(ids, (id, level) => {
    const found = lists[level]?.find((entry) => real(entry.id) === real(id));
    return found?.kind === "folder"
      ? Effect.succeed(found)
      : Effect.fail(new NotFound({ id }));
  });
  const entries = (lists.at(-1) ?? []).map((entry): Shown => {
    const there = real(entry.id);
    return there === entry.id ? entry : { ...entry, there };
  });
  return { entries: entries.sort(byName), path: folders } satisfies Folder;
});
