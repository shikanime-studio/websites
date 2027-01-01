import * as fc from "fast-check";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { studioApps } from "../../apps";
import { StudioHeader } from "./StudioHeader";
import { StudioTabBar } from "./StudioTabBar";

// Without a request, no theme or language was chosen.
vi.mock("@tanstack/react-start/server", () => ({
  getRequestHeader: () => undefined,
}));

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

  it("is called what the app calls it, wherever it stands", async () => {
    await fc.assert(
      fc.property(app, ({ home, others }) => {
        const own = { ...home, icon: <svg /> };
        const tabs = others.map((page) => ({ ...page, icon: <svg /> }));
        const all = [home, ...others].map((page) => ({
          ...page,
          hasIcon: true,
        }));
        expect(
          drawn(
            renderToStaticMarkup(
              <StudioHeader brand={{ name: "Fade", ...own }} links={tabs} />,
            ),
            "studio-nav-link",
          ),
        ).toEqual(all);
        expect(
          drawn(
            renderToStaticMarkup(
              <StudioTabBar home={own} label="Fade" tabs={tabs} />,
            ),
            "studio-tab",
          ),
        ).toEqual(all);
      }),
    );
  });

  it("greys a tab that leads nowhere yet, without an address", async () => {
    await fc.assert(
      fc.property(app, ({ home, others }) => {
        const html = renderToStaticMarkup(
          <StudioTabBar
            home={home}
            label="Fade"
            tabs={others.map((page) => ({
              ...page,
              icon: <svg />,
              disabledMessage: "Not now",
            }))}
          />,
        );
        expect(drawn(html, "studio-tab")).toHaveLength(1);
        expect(html.match(/<span aria-disabled="true"/g) ?? []).toHaveLength(
          others.length,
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
        for (const link of greyed) expect(link).not.toContain(" href=");
      }),
    );
  });

  it("has what is opened less often as its last tabs, and behind the name of the app", async () => {
    await fc.assert(
      fc.property(app, pages, ({ home, others }, last) => {
        const more = last.map((page) => ({
          ...page,
          icon: <svg />,
          purpose: "How to use it",
        }));
        const html = renderToStaticMarkup(
          <StudioHeader
            brand={{ name: "Fade", href: home.href, active: home.active }}
            more={more}
            links={others.map((page) => ({ ...page, icon: <svg /> }))}
          />,
        );
        const addresses = more.map(({ href }) => href);
        expect(
          drawn(html, "studio-nav-link")
            .slice(-more.length)
            .map(({ href }) => href),
        ).toEqual(addresses);

        // They are in a part of their own, before all the apps.
        const [own, apps, ...rest] = html.split('role="group"').slice(1);
        expect(rest).toEqual([]);
        const links = (part = "") =>
          Array.from(
            part.matchAll(/<a[^>]*class="studio-apps__link"[^>]*>/g),
            ([link]) => /href="([^"]*)"/.exec(link)?.[1],
          );
        expect(links(own)).toEqual(addresses);
        expect(links(apps)).toHaveLength(studioApps.length + 1);
      }),
    );
  });

  it("has one key for how it looks and works, whatever the app gives it", async () => {
    await fc.assert(
      fc.property(app, fc.option(fc.webPath()), ({ home }, settings) => {
        const html = renderToStaticMarkup(
          <StudioHeader
            brand={{ name: "Fade", ...home }}
            {...(settings === null ? {} : { settings })}
          />,
        );
        const keys = Array.from(
          html.matchAll(
            /class="studio-settings-key"[^>]*popoverTarget="([^"]*)"/gi,
          ),
          ([, opened]) => opened,
        );
        expect(keys).toEqual(["studio-settings"]);
        // The theme and the language, and the page of the app if it has one.
        expect(html.match(/<fieldset/g)).toHaveLength(2);
        expect(html.match(/studio-choice--all/g) ?? []).toHaveLength(
          settings === null ? 0 : 1,
        );
      }),
    );
  });

  it("can have a page among its tabs that is behind the name of the app too", async () => {
    await fc.assert(
      fc.property(app, fc.func(fc.boolean()), ({ home, others }, isBehind) => {
        const links = others.map((page) => ({
          ...page,
          icon: <svg />,
          ...(isBehind(page.href) ? { purpose: "What it does" } : {}),
        }));
        const html = renderToStaticMarkup(
          <StudioHeader
            brand={{ name: "Fade", href: home.href, active: home.active }}
            links={links}
          />,
        );
        // Its place among the tabs stays the one that the app gave it.
        expect(drawn(html, "studio-nav-link").map(({ href }) => href)).toEqual(
          [home, ...others].map(({ href }) => href),
        );
        const behind = links.filter((page) => "purpose" in page);
        const own = html.split('role="group"').slice(1);
        expect(own).toHaveLength(behind.length > 0 ? 2 : 1);
        for (const { href } of behind)
          expect(own[0]).toContain(`href="${href}"`);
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
