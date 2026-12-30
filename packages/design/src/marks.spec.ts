import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { studioApps, studioSite } from "./apps";
import { markOf, marks } from "./marks";

describe("markOf", () => {
  it("gives every app in the menu a mark of its own", () => {
    const found = studioApps.map(({ name }) => markOf(name));
    expect(found).not.toContain(undefined);
    expect(new Set(found).size).toBe(studioApps.length);
  });

  it("leaves the studio, and any other name, to the studio's logo", async () => {
    expect(markOf(studioSite.name)).toBeUndefined();
    await fc.assert(
      fc.property(fc.string(), (name) => {
        fc.pre(!Object.keys(marks).includes(name.toLowerCase()));
        expect(markOf(name)).toBeUndefined();
      }),
    );
  });
});
