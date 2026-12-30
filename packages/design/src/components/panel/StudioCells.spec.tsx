import * as fc from "fast-check";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StudioCells } from "./StudioCells";

const words = fc.stringMatching(/^\w[\w ]{0,30}$/);
const cells = fc.uniqueArray(fc.record({ title: words, body: words }), {
  maxLength: 8,
  selector: ({ title }) => title,
});

describe("cells side by side", () => {
  it("have their titles in order, and numbers only when they follow each other", async () => {
    await fc.assert(
      fc.property(
        cells,
        fc.constantFrom(2, 3),
        fc.boolean(),
        (given, level, isOrdered) => {
          const html = renderToStaticMarkup(
            <StudioCells cells={given} isOrdered={isOrdered} level={level} />,
          );
          const titles = html.matchAll(
            new RegExp(`<h${level}[^>]*>([^<]+)</h${level}>`, "g"),
          );
          expect(Array.from(titles, ([, title]) => title)).toEqual(
            given.map(({ title }) => title),
          );
          const numbers = html.matchAll(/studio-label">(\d+)</g);
          expect(Array.from(numbers, ([, number]) => Number(number))).toEqual(
            isOrdered ? given.map((_, index) => index + 1) : [],
          );
        },
      ),
    );
  });
});
