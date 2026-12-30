import type { ReactNode } from "react";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { studioApps } from "../../apps";
import { StudioLeavingButton } from "./StudioLeavingButton";
import { StudioLeavingLink } from "./StudioLeavingLink";

/** Everything on the page, with the bubble that a button has beside it. */
const drawn = async (node: ReactNode) => {
  await cleanup();
  await render(node);
  return document.body.innerHTML;
};

const app = fc.constantFrom(...studioApps);
const path = fc.stringMatching(/^\/[a-z0-9/]{0,20}$/).filter(
  // `//host` is another site.
  (address) => !address.startsWith("//"),
);
const label = fc.stringMatching(/^[a-z][a-z ]{0,20}$/);
const target = fc.constantFrom(undefined, "_blank");

describe("what leaves the app", () => {
  it("has the arrow, and says where it leads and whether in a new tab", async () => {
    await fc.assert(
      fc.asyncProperty(
        app,
        path,
        label,
        target,
        async (to, page, words, tab) => {
          const href = `${to.href}${page}`;
          const props = tab === undefined ? {} : { target: tab };
          for (const html of [
            await drawn(
              <StudioLeavingLink href={href} {...props}>
                {words}
              </StudioLeavingLink>,
            ),
            await drawn(
              <StudioLeavingButton href={href} label={words} {...props} />,
            ),
          ]) {
            expect(html).toContain("data-leaving");
            expect(html).toContain(
              `Opens ${to.name}${tab ? " in a new tab" : ""}`,
            );
          }
        },
      ),
      { numRuns: 30 },
    );
  });

  it("has none for a page of the app itself", async () => {
    await fc.assert(
      fc.asyncProperty(path, label, async (href, words) => {
        const html = await drawn(
          <>
            <StudioLeavingLink href={href}>{words}</StudioLeavingLink>
            <StudioLeavingButton href={href} label={words} />
          </>,
        );
        expect(html).not.toContain("data-leaving");
        expect(html).not.toContain("Opens");
      }),
      { numRuns: 30 },
    );
  });

  it("marks a button that leaves later, and one that is greyed says why", async () => {
    await fc.assert(
      fc.asyncProperty(app, label, label, async (to, words, why) => {
        const marked = await drawn(
          <StudioLeavingButton label={words} to={to.href} />,
        );
        expect(marked).toContain("data-leaving");
        expect(marked).toContain(`Opens ${to.name}`);
        const greyed = await drawn(
          <StudioLeavingButton
            href={to.href}
            isDisabled
            label={words}
            tooltip={why}
          />,
        );
        expect(greyed).toContain(why);
        expect(greyed).not.toContain("Opens");
      }),
      { numRuns: 30 },
    );
  });
});
