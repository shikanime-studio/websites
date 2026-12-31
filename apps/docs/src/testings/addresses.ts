import * as fc from "fast-check";

/** A name as the files of `docs/` have it. `index` opens a folder. */
export const name = fc
  .stringMatching(/^[a-z]{1,8}(?:-[a-z]{1,6})?$/)
  .filter((word) => word !== "index");

/** The id of a page in one or two folders. */
export const id = fc
  .tuple(
    fc.array(name, { minLength: 1, maxLength: 2 }),
    fc.oneof(name, fc.constant("index")),
  )
  .map(([folders, file]) => [...folders, file].join("/"));
