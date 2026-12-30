import * as fc from "fast-check";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StudioHeader } from "./StudioHeader";
import { StudioTabBar } from "./StudioTabBar";

const href = fc.stringMatching(/^\/[a-z0-9/]{0,20}$/);
const pages = fc.uniqueArray(
  fc.record({
    href,
    label: fc.stringMatching(/^\w[\w ]{0,30}$/),
    active: fc.boolean(),
  }),
  { maxLength: 5, minLength: 1, selector: (page) => page.href },
);
/** The first page of an app, and the others. */
const app = pages.map(([home, ...others]) => ({ home: home!, others }));

/** Every tab drawn with a class, in order. */
const drawn = (html: string, name: string) =>
  Array.from(
    html.matchAll(new RegExp(`<a class="${name}".*?</a>`, "g")),
    ([tab]) => ({
      href: /href="([^"]*)"/.exec(tab)?.[1],
      label: /<span[^>]*>([^<]*)</.exec(tab)?.[1],
      active: tab.includes('aria-current="page"'),
      hasIcon: tab.includes("<svg"),
    }),
  );

describe("home", () => {
  it("comes first in the header, and each page has its icon", async () => {
    await fc.assert(
      fc.property(app, ({ home, others }) => {
        const html = renderToStaticMarkup(
          <StudioHeader
            brand={{ name: "Fade", href: home.href, active: home.active }}
            links={others.map((page) => ({
              ...page,
              icon: <svg />,
            }))}
          />,
        );
        expect(drawn(html, "studio-nav-link")).toEqual(
          [{ ...home, label: "Home" }, ...others].map((page) => ({
            ...page,
            hasIcon: true,
          })),
        );
      }),
    );
  });

  it("leaves out the address of what leads nowhere", async () => {
    await fc.assert(
      fc.property(app, fc.stringMatching(/^\w{1,20}$/), (pages, reason) => {
        const html = renderToStaticMarkup(
          <StudioHeader
            brand={{ name: "Fade", ...pages.home }}
            links={pages.others.map((page) => ({
              ...page,
              icon: <svg />,
              disabledMessage: reason,
            }))}
          />,
        );
        const greyed = Array.from(
          html.matchAll(/<span aria-disabled="true"[^>]*>/g),
          ([link]) => link,
        );
        expect(greyed).toHaveLength(pages.others.length);
        for (const link of greyed) expect(link).not.toContain("href");
      }),
    );
  });

  it("comes first under the thumb, where an app gives it", async () => {
    await fc.assert(
      fc.property(app, fc.boolean(), ({ home, others }, hasHome) => {
        const html = renderToStaticMarkup(
          <StudioTabBar
            label="Fade"
            tabs={others.map((page) => ({ ...page, icon: <svg /> }))}
            {...(hasHome
              ? { home: { href: home.href, active: home.active } }
              : {})}
          />,
        );
        expect(drawn(html, "studio-tab")).toEqual(
          [...(hasHome ? [{ ...home, label: "Home" }] : []), ...others].map(
            (page) => ({ ...page, hasIcon: true }),
          ),
        );
      }),
    );
  });
});
