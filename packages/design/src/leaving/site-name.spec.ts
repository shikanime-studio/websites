import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { studioApps, studioSite } from "../apps";
import { developmentSite } from "../ports";
import { siteNameOf } from "./site-name";

const path = fc.webPath();

describe("the name of the site that a link leads to", () => {
  it("is that of the app, for every page of every app", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(studioSite, ...studioApps),
        path,
        ({ name, href }, page) => {
          expect(siteNameOf(`${href}${page}`)).toBe(name);
        },
      ),
    );
  });

  it("is the same while the apps are worked on", async () => {
    await fc.assert(
      fc.property(path, (page) => {
        expect(siteNameOf(`${developmentSite("fade")}${page}`)).toBe("Fade");
        expect(siteNameOf(`${developmentSite("www")}${page}`)).toBe(
          studioSite.name,
        );
      }),
    );
  });

  it("is the host of any other site, without its www", async () => {
    await fc.assert(
      fc.property(fc.domain(), path, fc.boolean(), (host, page, hasWww) => {
        fc.pre(!host.startsWith("www."));
        const address = `https://${hasWww ? "www." : ""}${host}${page}`;
        expect(siteNameOf(address)).toBe(host.toLowerCase());
      }),
    );
  });

  it("is none for what stays, or is no page", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom("/", "#", "?", "mailto:", "blob:https://a.test/", ""),
        fc.stringMatching(/^[a-z0-9]{0,20}$/),
        (start, rest) => {
          expect(siteNameOf(`${start}${rest}`)).toBeNull();
        },
      ),
    );
  });
});
