import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { literal } from "./script";

const text = fc.oneof(
  fc.string({ unit: "binary" }),
  fc
    .array(
      fc.constantFrom("</script>", "<!--", "\u2028", "\u2029", '"', "\\", "a"),
    )
    .map((parts) => parts.join("")),
);

describe("literal", () => {
  it("is the same text again when it is read", async () => {
    await fc.assert(
      fc.property(text, (text) => {
        expect(JSON.parse(literal(text))).toBe(text);
      }),
    );
  });

  it("never ends the script or the line that it is in", async () => {
    await fc.assert(
      fc.property(text, (text) => {
        expect(literal(text)).not.toMatch(/[<>\n\r\u2028\u2029]/);
      }),
    );
  });
});
