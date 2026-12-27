import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  studioThemes,
  themeAttribute,
  themeCookie,
  themeCookieName,
  themeInCookie,
  themeOf,
} from "./theme";

const theme = fc.constantFrom(...studioThemes);
const place = fc.record({
  hostname: fc.domain(),
  protocol: fc.constantFrom("http:", "https:"),
});

describe("the chosen theme", () => {
  it("is read back from its cookie", async () => {
    await fc.assert(
      fc.property(theme, place, (chosen, where) => {
        const [pair = ""] = themeCookie(chosen, where).split(";");
        expect(themeInCookie(pair)).toBe(chosen);
      }),
    );
  });

  it("is none when the cookie holds anything else", async () => {
    const other = fc
      .stringMatching(/^\w{0,10}$/)
      .filter((text) => studioThemes.every((known) => known !== text));
    await fc.assert(
      fc.property(other, (text) => {
        expect(themeOf(text)).toBeUndefined();
        expect(themeInCookie(`${themeCookieName}=${text}`)).toBeUndefined();
      }),
    );
  });

  it("is on the page, unless the device decides", () => {
    for (const chosen of studioThemes) {
      expect(themeAttribute(chosen) ?? "system").toBe(chosen);
    }
  });
});
