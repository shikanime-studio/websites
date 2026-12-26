import type { FileItem } from "./fs";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { indexOfName } from "./gallery-atoms";

const item = (name: string) =>
  ({ handle: { name }, sidecars: [], mimeType: "image/jpeg" }) as unknown as FileItem;
const names = fc.uniqueArray(fc.string({ minLength: 1 }), { minLength: 1 });

describe("the photo that was selected", () => {
  it("is found by its name, wherever other files have moved it", async () => {
    await fc.assert(
      fc.property(names, fc.nat(), (all, pick) => {
        const name = all[pick % all.length]!;
        const files = [...all].sort().map(item);
        expect(files[indexOfName(files, name)]?.handle.name).toBe(name);
      }),
    );
  });

  it("gives way to the first when it is gone or was never chosen", async () => {
    await fc.assert(
      fc.property(names, ([gone, ...rest]) => {
        const files = rest.map(item);
        expect(indexOfName(files, gone!)).toBe(0);
        expect(indexOfName(files, null)).toBe(0);
      }),
    );
  });
});
