import { previewPart } from "@shikanime-studio/design/tiles/grid";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { storedGrids } from "../../testings/stored-grids";
import { fromStored, StoredPartSchema } from "./stored-grid";

describe("fromStored", () => {
  it("has the preview where an earlier Fade had the photo", async () => {
    await fc.assert(
      fc.property(storedGrids, (stored) => {
        const text = JSON.stringify(stored);
        const now = JSON.stringify(fromStored(stored));
        const preview = JSON.stringify(previewPart);
        expect(now).toBe(text.replaceAll('{"_tag":"photo"}', preview));
      }),
    );
  });

  it("is read from what was stored", async () => {
    const Stored = Schema.fromJsonString(StoredPartSchema);
    await fc.assert(
      fc.property(storedGrids, (stored) => {
        const text = Schema.encodeSync(Stored)(stored);
        expect(Schema.decodeUnknownSync(Stored)(text)).toEqual(stored);
      }),
    );
  });
});
