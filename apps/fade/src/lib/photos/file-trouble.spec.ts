import { Shortfalls } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, it } from "vitest";
import { rawTrouble } from "./file-trouble";

const trouble = fc.constantFrom(...Shortfalls, "unreadable" as const);
const signs = fc.record({
  opened: fc.option(trouble),
  checked: fc.option(trouble),
  isPreviewLost: fc.boolean(),
  hasNoGpu: fc.boolean(),
});

describe("rawTrouble", () => {
  it("goes by what came of opening it, once that is known", async () => {
    await fc.assert(
      fc.property(signs, trouble, (signs, opened) => {
        return rawTrouble({ ...signs, opened }) === opened;
      }),
    );
  });

  it("says that nothing shows when neither its JPEG nor its sensor can", async () => {
    await fc.assert(
      fc.property(signs, (signs) => {
        fc.pre(signs.isPreviewLost && !signs.opened);
        const isSensorLost = signs.checked !== null || signs.hasNoGpu;
        return (rawTrouble(signs) === "unreadable") === isSensorLost;
      }),
    );
  });

  it("tells what the start of the file did while its JPEG shows", async () => {
    await fc.assert(
      fc.property(signs, (signs) => {
        fc.pre(!signs.isPreviewLost && !signs.opened);
        return rawTrouble(signs) === signs.checked;
      }),
    );
  });
});
