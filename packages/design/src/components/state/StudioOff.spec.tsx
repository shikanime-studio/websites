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

  it("shows only what is in it without a reason", async () => {
    await fc.assert(
      fc.property(words, (text) => {
        const shown = <p>{text}</p>;
        for (const children of [shown, () => shown]) {
          const html = renderToStaticMarkup(
            <StudioOff reason={undefined}>{children}</StudioOff>,
          );
          // All that is around it takes no part in the layout.
          expect(
            html.replace(/<div class="studio-off-not"[^>]*>|<\/div>/g, ""),
          ).toBe(renderToStaticMarkup(shown));
          expect(html).not.toContain("inert");
        }
      }),
    );
  });

  it("keeps everything in its place when a reason comes or goes", async () => {
    // React keeps what has the same place among the same elements.
    const placesOf = (html: string) =>
      html
        .split("<p>")[0]
        ?.replace(/<span class="studio-off__label">.*?<\/span><\/span>/s, "")
        .match(/<div/g)?.length;
    await fc.assert(
      fc.property(reasons, words, (reason, text) => {
        const shown = <p>{text}</p>;
        for (const children of [shown, () => shown]) {
          const [on, off] = [undefined, reason].map((one) =>
            renderToStaticMarkup(
              <StudioOff reason={one}>{children}</StudioOff>,
            ),
          );
          expect(placesOf(on ?? "")).toBe(placesOf(off ?? ""));
        }
      }),
    );
  });
});
