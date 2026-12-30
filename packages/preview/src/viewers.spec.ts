import type { Viewer } from "./viewers";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { kindOf } from "./media-type";
import { ownViewers, viewerOf } from "./viewers";

const type = fc.oneof(
  fc.constant(undefined),
  fc
    .tuple(
      fc.constantFrom("image", "video", "audio", "text", "application"),
      fc.constantFrom(
        ...["png", "x-fujifilm-raf", "x-sony-arw", "pdf", "json", "zip"],
        "plain",
      ),
    )
    .map((parts) => parts.join("/")),
);

describe("ownViewers", () => {
  it("has one viewer for each file that can be shown, and none for others", async () => {
    await fc.assert(
      fc.property(type, (type) => {
        const takers = ownViewers.filter((viewer) => viewer.shows(type));
        expect(takers).toHaveLength(kindOf(type) === "other" ? 0 : 1);
      }),
    );
  });
});

describe("viewerOf", () => {
  it("gives the first that takes the file", async () => {
    const lists = fc.uniqueArray(
      fc.record({ id: fc.string(), takes: fc.boolean() }),
      { selector: ({ id }) => id },
    );
    await fc.assert(
      fc.property(lists, type, (list, type) => {
        const viewers = list.map(({ id, takes }): Viewer => ({
          ...{ id, shows: () => takes },
          Show: () => null,
        }));
        expect(viewerOf(viewers, type)?.id).toBe(
          list.find(({ takes }) => takes)?.id,
        );
      }),
    );
  });
});
