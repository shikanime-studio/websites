import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { driveName, readDriveName } from "./drive-storage";

const id = fc.stringMatching(/^[\w-]{1,32}$/);
const place = fc.tuple(id, fc.option(fc.string({ unit: "grapheme" })));

describe("what a drive is called on a device", () => {
  it("tells whose it is, and the project, and is not another's", async () => {
    await fc.assert(
      fc.property(place, place, (one, other) => {
        const name = driveName(...one);
        expect(readDriveName(name)).toEqual({
          owner: one[0],
          project: one[1],
        });
        const isSame = one[0] === other[0] && one[1] === other[1];
        expect(driveName(...other) === name).toBe(isSame);
      }),
    );
  });

  it("is told from what this app did not name", async () => {
    await fc.assert(
      fc.property(fc.string(), (name) => {
        const read = readDriveName(name);
        if (read) expect(driveName(read.owner, read.project)).toBe(name);
      }),
      { examples: [["studio"], ["a project-%"], ["a own b"], [" own"]] },
    );
  });
});
