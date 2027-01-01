import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { studioApps, studioSite } from "./apps";
import { studioCookie, valueInCookie } from "./cookie";

const name = fc.stringMatching(/^[a-z][a-z-]{0,11}$/);
const value = fc.stringMatching(/^[\w.]{1,12}$/);
const pairs = fc.array(fc.tuple(name, value));
const written = (all: ReadonlyArray<readonly [string, string]>) =>
  all.map(([key, held]) => `${key}=${held}`);

describe("a cookie of the studio", () => {
  it("is read back among any others", async () => {
    await fc.assert(
      fc.property(name, value, pairs, pairs, (mine, held, before, after) => {
        const others = before.filter(([key]) => key !== mine);
        const [pair = ""] = studioCookie(mine, held, {
          hostname: "localhost",
          protocol: "http:",
        }).split(";");
        const header = [...written(others), pair, ...written(after)].join("; ");
        expect(valueInCookie(mine, header)).toBe(held);
      }),
    );
  });

  it("is not there when only others are", async () => {
    await fc.assert(
      fc.property(name, pairs, (mine, all) => {
        const others = written(all.filter(([key]) => key !== mine));
        expect(valueInCookie(mine, others.join("; "))).toBeUndefined();
      }),
    );
  });

  it("is kept for as long as it is told", async () => {
    await fc.assert(
      fc.property(name, value, fc.nat(), (mine, held, seconds) => {
        const cookie = studioCookie(mine, held, {
          ...{ hostname: "localhost", protocol: "http:" },
          kept: seconds,
        });
        expect(cookie.split("; ")).toContain(`Max-Age=${seconds}`);
      }),
    );
  });

  it("is one for all apps, and stays on any other address", async () => {
    const address = fc.oneof(
      fc.constantFrom(studioSite, ...studioApps).map(({ href }) => href),
      fc.webUrl({ validSchemes: ["http", "https"] }),
    );
    await fc.assert(
      fc.property(name, value, address, (mine, held, href) => {
        const { hostname, protocol } = new URL(href);
        const parts = studioCookie(mine, held, { hostname, protocol }).split(
          "; ",
        );
        expect(parts.includes("Domain=shikanime.studio")).toBe(
          /(?:^|\.)shikanime\.studio$/.test(hostname),
        );
        expect(parts.includes("Secure")).toBe(protocol === "https:");
      }),
    );
  });
});
