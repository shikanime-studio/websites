import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { linkedDataText, studioData, trailData } from "./linked-data";

describe("the text of linked data", () => {
  it("never ends its script, and says the same", async () => {
    const text = fc
      .array(fc.oneof(fc.string(), fc.constantFrom("</script>", "<!--")))
      .map((parts) => parts.join(""));
    await fc.assert(
      fc.property(text, (description) => {
        const data = studioData(description);
        expect(linkedDataText(data)).not.toContain("<");
        expect(JSON.parse(linkedDataText(data))).toEqual(data);
      }),
    );
  });
});

describe("the way to a page", () => {
  it("counts every step from one, in order", async () => {
    const step = fc.record({
      path: fc.webPath().map((path) => `/${path.replace(/^\/+/, "")}`),
      label: fc.string(),
    });
    await fc.assert(
      fc.property(fc.array(step), (steps) => {
        expect(trailData("https://example.com", steps)).toMatchObject({
          itemListElement: steps.map(({ label }, index) => ({
            name: label,
            position: index + 1,
          })),
        });
      }),
    );
  });
});
