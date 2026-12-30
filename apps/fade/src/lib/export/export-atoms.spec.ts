import type { FileItem } from "../photos/fs";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { selectedPhotos } from "./export-atoms";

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

describe("selectedPhotos", () => {
  it("are the photos that were chosen, or the one on screen", async () => {
    await fc.assert(
      fc.property(folder, ({ files, shown }) => {
        const items = files.map(({ isPhoto }, i) => item(`${i}`, isPhoto));
        const chosen = items.filter((_, i) => files[i]!.isChosen);
        const selected = selectedPhotos(items[shown]!, chosen);
        items.forEach((file, i) => {
          const { isPhoto, isChosen } = files[i]!;
          const isSelected = chosen.length > 0 ? isChosen : i === shown;
          expect(selected.includes(file)).toBe(isPhoto && isSelected);
        });
        expect(selectedPhotos(null, [])).toEqual([]);
      }),
    );
  });
});
