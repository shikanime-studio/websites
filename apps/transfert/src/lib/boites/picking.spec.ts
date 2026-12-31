import * as fc from "fast-check";
import { expect, it } from "vitest";
import { foldersIn, Top, wayTo } from "./picking";

const folders = fc.array(fc.uuid(), { maxLength: 6 });

it("finds the same folders again from the address", () =>
  fc.assert(
    fc.property(folders, (ids) => {
      expect(foldersIn(wayTo(ids))).toEqual(ids);
    }),
  ));

it("starts at the top", () => {
  expect(foldersIn(Top)).toEqual([]);
  expect(wayTo([])).toBe(Top);
});
