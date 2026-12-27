import * as fc from "fast-check";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StudioPath } from "./StudioPath";

const label = fc.stringMatching(/^\w[\w ]{0,30}$/);
const levels = fc.uniqueArray(
  fc.record({ href: fc.stringMatching(/^\/[a-z0-9/]{1,20}$/), label }),
  { maxLength: 8, selector: ({ href }) => href },
);

/** Every level drawn, with its address or none, and whether one is on it. */
const drawn = (html: string) =>
  Array.from(html.matchAll(/<li.*?<\/li>/g), ([item]) => ({
    href: /href="([^"]*)"/.exec(item)?.[1],
    label: />([^<>]+)</.exec(item)?.[1],
    isHere: item.includes('aria-current="page"'),
  }));

describe("the way back", () => {
  it("leads to every page above, in order, and ends at this one", async () => {
    await fc.assert(
      fc.property(levels, label, (above, current) => {
        const html = renderToStaticMarkup(
          <StudioPath current={current} levels={above} />,
        );
        expect(drawn(html)).toEqual([
          ...above.map((level) => ({ ...level, isHere: false })),
          { href: undefined, label: current, isHere: true },
        ]);
      }),
    );
  });

  it("claims to be nowhere until the name of the page is known", async () => {
    await fc.assert(
      fc.property(levels, (above) => {
        const html = renderToStaticMarkup(<StudioPath levels={above} />);
        expect(drawn(html)).toEqual(
          above.map((level) => ({ ...level, isHere: false })),
        );
      }),
    );
  });
});
