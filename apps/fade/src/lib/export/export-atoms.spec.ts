import type { FileItem } from "../photos/fs";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { choicesOf } from "./export-atoms";

const item = (name: string, isPhoto: boolean) =>
  ({ name, mimeType: isPhoto ? "image/jpeg" : "video/mp4" }) as FileItem;

const folder = fc
  .array(fc.record({ isPhoto: fc.boolean(), isChosen: fc.boolean() }), {
    minLength: 1,
    maxLength: 8,
  })
  .chain((files) =>
    fc.record({ files: fc.constant(files), shown: fc.nat(files.length - 1) }),
  );

describe("choicesOf", () => {
  it("offers only photos, and no choice twice", async () => {
    await fc.assert(
      fc.property(folder, ({ files, shown }) => {
        const items = files.map(({ isPhoto }, i) => item(`${i}`, isPhoto));
        const chosen = items.filter((_, i) => files[i]!.isChosen);
        const choices = choicesOf(items[shown]!, chosen, items);
        const photos = items.filter((_, i) => files[i]!.isPhoto);

        expect(choices.get("one")).toEqual(
          files[shown]!.isPhoto ? [items[shown]] : [],
        );
        expect(choices.get("all")).toEqual(
          photos.length > 1 ? photos : undefined,
        );
        const several = chosen.filter((file) => photos.includes(file));
        expect(choices.get("chosen")).toEqual(
          several.length > 1 && several.length < photos.length
            ? several
            : undefined,
        );
      }),
    );
  });
});
