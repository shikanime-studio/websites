import * as fc from "fast-check";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StudioOff } from "./StudioOff";

const words = fc.stringMatching(/^\w[\w ]{0,30}$/);
const reasons = fc.record({ label: words, what: words, help: words });
const key = (off: { isDisabled?: true; "aria-describedby"?: string }) => (
  <button
    aria-describedby={off["aria-describedby"]}
    data-key=""
    disabled={off.isDisabled}
    type="button"
  />
);

describe("what is off", () => {
  it("describes a single key with what does not work and what helps", async () => {
    await fc.assert(
      fc.property(reasons, (reason) => {
        const html = renderToStaticMarkup(
          <StudioOff reason={reason}>{key}</StudioOff>,
        );
        const id = /aria-describedby="([^"]+)" data-key="" disabled=""/.exec(
          html,
        )?.[1];
        expect(id).toBeDefined();
        expect(html).toContain(
          `id="${String(id)}">${reason.what} ${reason.help}</span>`,
        );
        // Not by its color alone.
        expect(html).toContain(reason.label);
      }),
    );
  });

  it("lets nothing in a group be reached, and labels it", async () => {
    await fc.assert(
      fc.property(reasons, words, (reason, text) => {
        const html = renderToStaticMarkup(
          <StudioOff reason={reason}>
            <p>{text}</p>
          </StudioOff>,
        );
        expect(html).toContain(`inert=""><p>${text}</p>`);
        expect(html).toContain(reason.label);
      }),
    );
  });

  it("leads to where it is put right, if there is such a place", async () => {
    await fc.assert(
      fc.property(reasons, words, fc.webPath(), (reason, label, path) => {
        const link = { href: `/settings${path}`, label };
        const linksIn = (one: Parameters<typeof StudioOff>[0]["reason"]) =>
          renderToStaticMarkup(<StudioOff reason={one}>{key}</StudioOff>).match(
            /<a /g,
          )?.length ?? 0;
        expect(linksIn(reason)).toBe(0);
        expect(linksIn({ ...reason, link })).toBe(1);
      }),
    );
  });

  it("changes nothing without a reason", async () => {
    await fc.assert(
      fc.property(words, (text) => {
        const inside = <p>{text}</p>;
        const off = (children: Parameters<typeof StudioOff>[0]["children"]) =>
          renderToStaticMarkup(
            <StudioOff reason={undefined}>{children}</StudioOff>,
          );
        expect(off(inside)).toBe(renderToStaticMarkup(inside));
        expect(off(key)).toBe(renderToStaticMarkup(key({})));
      }),
    );
  });
});
