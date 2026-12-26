import { describe, expect, it } from "vitest";
import { sections } from "./sections";

describe("sections", () => {
  it("gives every section its own address", () => {
    expect(new Set(sections.map(({ id }) => id)).size).toBe(sections.length);
  });

  it("writes addresses that need no escaping", () => {
    for (const { id } of sections) {
      expect(encodeURIComponent(id)).toBe(id);
    }
  });
});
