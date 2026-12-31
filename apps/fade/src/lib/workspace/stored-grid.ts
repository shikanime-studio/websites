import type { Line, Part, Space } from "@shikanime-studio/design/tiles/grid";
import {
  lineSchema,
  previewPart,
  SpaceSchema,
} from "@shikanime-studio/design/tiles/grid";
import { Schema } from "effect";

/** The preview, as a Fade before it was a panel stored it. */
const PhotoSchema = Schema.TaggedStruct("photo", {});

/** As it is stored, which may be by another Fade. */
export type StoredPart =
  | Space
  | typeof PhotoSchema.Type
  | (Omit<Line, "parts"> & { readonly parts: readonly StoredPart[] });

export const StoredPartSchema: Schema.Codec<StoredPart> = Schema.Union([
  SpaceSchema,
  PhotoSchema,
  lineSchema(() => StoredPartSchema),
]);

/** With the preview as the panel that it is by now. */
export const fromStored = (stored: StoredPart): Part => {
  switch (stored._tag) {
    case "photo":
      return previewPart;
    case "space":
      return stored;
    case "line":
      return { ...stored, parts: stored.parts.map(fromStored) };
  }
};
