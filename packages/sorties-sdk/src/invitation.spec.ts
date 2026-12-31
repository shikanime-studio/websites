import { Option } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { invitationPath, tokenOfLink } from "./invitation";

const site = fc
  .webAuthority({ withPort: true })
  .map((authority) => new URL(`https://${authority}`).origin);
const token = fc.stringMatching(/^[a-f0-9]{24}$/);

describe("the link of a sortie", () => {
  it("says which one it opens, whatever stands behind it", async () => {
    await fc.assert(
      fc.property(
        site,
        token,
        fc.constantFrom("", "/", "?open=date", "#files"),
        (at, which, rest) => {
          expect(
            tokenOfLink(at, `${at}${invitationPath(which)}${rest}`),
          ).toEqual(Option.some(which));
        },
      ),
    );
  });

  it("is one of Sorties itself, and of nobody else", async () => {
    await fc.assert(
      fc.property(site, site, token, (at, other, which) => {
        fc.pre(at !== other);
        expect(tokenOfLink(at, `${other}${invitationPath(which)}`)).toEqual(
          Option.none(),
        );
      }),
    );
  });

  it("is not just any address, or any text", async () => {
    await fc.assert(
      fc.property(site, fc.oneof(fc.webPath(), fc.string()), (at, path) => {
        fc.pre(!/^\/s\/[a-f0-9]{24}/.test(path));
        expect(tokenOfLink(at, `${at}${path}`)).toEqual(Option.none());
        expect(tokenOfLink(at, path)).toEqual(Option.none());
      }),
    );
  });
});
