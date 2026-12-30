import type { Asked } from "./plan";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { planFor } from "./plan";

const origin = "https://app.example";
const word = fc.stringMatching(/^[a-z0-9]{1,8}$/);
const pathname = fc
  .array(word, { maxLength: 3 })
  .map((parts) => `/${parts.join("/")}`);

const asked: fc.Arbitrary<Asked> = fc.record({
  method: fc.constantFrom("GET", "POST", "DELETE", "HEAD"),
  url: fc
    .tuple(fc.constantFrom(origin, "https://other.example"), pathname)
    .map(([site, path]) => site + path),
  mode: fc.constantFrom("navigate", "cors", "no-cors", "same-origin"),
  destination: fc.constantFrom("document", "iframe", "image", "script", ""),
  isPartial: fc.boolean(),
});

describe("what the worker does with a request", () => {
  it("leaves alone what is written, partial or asked of another site", async () => {
    await fc.assert(
      fc.property(asked, fc.uniqueArray(pathname), (request, files) => {
        fc.pre(
          request.method !== "GET" ||
            request.isPartial ||
            !request.url.startsWith(`${origin}/`),
        );
        const plan = planFor(request, { origin, files: new Set(files) });
        expect(plan).toBe("network");
      }),
    );
  });

  it("never keeps what only the server can say", async () => {
    await fc.assert(
      fc.property(
        asked,
        fc.constantFrom("/api", "/rpc"),
        pathname,
        (request, served, rest) => {
          const path = rest === "/" ? served : served + rest;
          const url = origin + path;
          // Not even when a file of the build had that address.
          const files = new Set([path]);
          expect(planFor({ ...request, url }, { origin, files })).toBe(
            "network",
          );
        },
      ),
    );
  });

  it("keeps the pictures and typefaces that a build did not name", () => {
    for (const destination of ["image", "font"]) {
      const request = {
        method: "GET",
        url: `${origin}/assets/seen`,
        mode: "cors",
        destination,
        isPartial: false,
      };
      expect(planFor(request, { origin, files: new Set() })).toBe("picture");
    }
  });

  it("answers a page that is opened, and not one inside of another", async () => {
    await fc.assert(
      fc.property(
        pathname,
        fc.constantFrom("document", "iframe"),
        (path, destination) => {
          fc.pre(!/^\/(?:api|rpc)(?:\/|$)/.test(path));
          const plan = planFor(
            {
              method: "GET",
              url: origin + path,
              mode: "navigate",
              destination,
              isPartial: false,
            },
            { origin, files: new Set() },
          );
          expect(plan).toBe(destination === "document" ? "page" : "network");
        },
      ),
    );
  });
});
