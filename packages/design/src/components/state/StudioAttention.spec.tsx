import * as fc from "fast-check";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { page } from "vitest/browser";
import { expectNameAfterPanel } from "../../testings/panel";
import { StudioAttention } from "./StudioAttention";

const words = fc.stringMatching(/^\w[\w ]{0,30}$/);
const troubles = fc.uniqueArray(
  fc.record({ id: words, what: words, help: words }),
  { maxLength: 6, selector: ({ id }) => id },
);

describe("the warning sign", () => {
  it("is there only while something is wrong, and counts it", async () => {
    await fc.assert(
      fc.property(troubles, (given) => {
        const html = renderToStaticMarkup(<StudioAttention troubles={given} />);
        expect(html.includes("<button")).toBe(given.length > 0);
        if (given.length > 0)
          expect(html).toContain(`Needs attention: ${String(given.length)}"`);
        expect(html.split("<li").length - 1).toBe(given.length);
        for (const { what, help } of given) {
          expect(html).toContain(`>${what}</p>`);
          expect(html).toContain(`>${help}</p>`);
        }
      }),
    );
  });

  it("reads out all that is wrong, from a place that is always there", async () => {
    await fc.assert(
      fc.property(troubles, (given) => {
        const said = given.map(({ what }) => what).join(" ");
        expect(
          renderToStaticMarkup(<StudioAttention troubles={given} />),
        ).toContain(`role="status">${said}</span>`);
      }),
    );
  });

  it("says its name once Escape has closed the list", async () => {
    await fc.assert(
      fc.asyncProperty(troubles, async (given) => {
        fc.pre(given.length > 0);
        await cleanup();
        const [first, ...others] = given;
        const actions = <button type="button">Mend it</button>;
        await render(
          <StudioAttention troubles={[{ ...first, actions }, ...others]} />,
        );
        await expectNameAfterPanel(
          page.getByRole("button", { name: /^Needs attention/ }),
          page.getByText("Mend it", { exact: true }),
          "Needs attention",
        );
      }),
      { numRuns: 5, endOnFailure: true },
    );
  });
});
