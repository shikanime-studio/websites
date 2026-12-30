import type { ExportOptions } from "@shikanime-studio/images";
import type { Stamp } from "../edits/edits";
import type { Batch, ReleasedPhoto, ReleaseLink } from "./releases";
import * as fc from "fast-check";
import { anyGraph } from "../edits/graph-fixture";

/** Releases for property tests. */

/** Few ids, so that two releases often have photos in common. */
export const anyPhotos: fc.Arbitrary<ReleasedPhoto[]> = fc.uniqueArray(
  fc.record({
    id: fc.constantFrom("a", "b", "c", "d"),
    name: fc.string(),
    graph: anyGraph,
  }),
  { minLength: 1, selector: ({ id }) => id },
);

export const anyOptions: fc.Arbitrary<ExportOptions> = fc.record(
  {
    type: fc.constantFrom("image/jpeg", "image/webp", "image/png"),
    quality: fc.constantFrom(0.5, 0.9),
    longEdge: fc.constantFrom(1080, 2048),
  },
  { requiredKeys: ["type", "quality"] },
);

export const anyBatch: fc.Arbitrary<Batch> = fc.record({
  photos: anyPhotos,
  options: anyOptions,
});

export const anyStamp: fc.Arbitrary<Stamp> = fc
  .record({ id: fc.uuid(), now: fc.nat() })
  .map(({ id, now }) => ({ id: () => id, now: () => now }));

/** Few ids, so that the same link often comes twice. */
export const anyLink: fc.Arbitrary<ReleaseLink> = fc.record({
  id: fc.constantFrom("a", "b", "c"),
  url: fc.webUrl(),
  expiresAt: fc.nat({ max: 100 }),
});

export const anyRelease = fc.record({
  ...{ project: fc.uuid(), number: fc.integer({ min: 1, max: 1e6 }) },
  ...{ batch: anyBatch, stamp: anyStamp },
});
