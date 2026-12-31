import { Option, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { LinkUrl } from "./contract";

const read = Schema.decodeUnknownOption(LinkUrl);
const address = fc.webUrl({ withFragments: true, withQueryParameters: true });

describe("the address of a link", () => {
  it("is one on the web, and stays as it was written", async () => {
    await fc.assert(
      fc.property(address, (url) => {
        expect(read(` ${url} `)).toEqual(Option.some(url));
      }),
    );
  });

  it("can be written without what comes before the site", async () => {
    await fc.assert(
      fc.property(fc.webAuthority(), fc.webPath(), (site, path) => {
        expect(read(`${site}${path}`)).toEqual(
          Option.some(`https://${site}${path}`),
        );
      }),
    );
  });

  it("never runs a script, or passes for another site", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(
          "javascript:",
          "data:",
          "vbscript:",
          "file://",
          "ftp://",
        ),
        fc.string(),
        fc.domain(),
        fc.domain(),
        (scheme, code, known, other) => {
          const taken = read(`${scheme}${code}`);
          if (Option.isSome(taken)) {
            expect(new URL(taken.value).protocol).toMatch(/^https?:$/);
          }
          expect(read(`https://${known}@${other}`)).toEqual(Option.none());
        },
      ),
    );
  });
});
