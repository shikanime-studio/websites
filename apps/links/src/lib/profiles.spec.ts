import { expect, it } from "vitest";
import { handles, profileOf } from "./profiles";

it("has a page for everyone, and only links that others can open", () => {
  for (const handle of handles) {
    const links = profileOf(handle)?.links ?? [];
    expect(links).not.toEqual([]);
    expect(new Set(links.map(({ href }) => href)).size).toBe(links.length);
    for (const { href } of links) {
      expect(new URL(href).protocol).toBe("https:");
    }
  }
});
