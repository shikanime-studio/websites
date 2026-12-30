import * as fc from "fast-check";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StudioUnsupported } from "./StudioUnsupported";
import { StudioUnsupportedNotice } from "./StudioUnsupportedNotice";

const words = fc.stringMatching(/^\w[\w ]{0,30}$/);
const given = fc.record({
  id: fc.stringMatching(/^[a-z]{1,10}$/),
  what: words,
  help: words,
});

describe("the sign for what does not work here", () => {
  it("describes a greyed key with what does not work and what helps", async () => {
    await fc.assert(
      fc.property(given, ({ id, what, help }) => {
        const html = renderToStaticMarkup(
          <StudioUnsupported help={help} id={id} what={what} />,
        );
        expect(html).toContain(`id="${id}">${what} ${help}</span>`);
        // Not by its color alone.
        expect(html).toContain("Doesn&#x27;t work here");
      }),
    );
  });

  it("says all of it at once as a notice, under the same id", async () => {
    await fc.assert(
      fc.property(given, words, ({ id, what, help }, label) => {
        const html = renderToStaticMarkup(
          <StudioUnsupportedNotice
            help={help}
            id={id}
            link={{ href: "/settings", label }}
            what={what}
          />,
        );
        for (const part of [`id="${id}"`, what, help, label])
          expect(html).toContain(part);
      }),
    );
  });
});
