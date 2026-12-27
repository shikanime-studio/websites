import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { studioApps } from "../apps";
import { languageCookie, languageInCookie } from "./cookie";
import { languages } from "./languages";

const language = fc.constantFrom(...languages.map(({ code }) => code));
const other = fc
  .tuple(fc.stringMatching(/^[a-z]{1,8}$/), fc.stringMatching(/^[\w.]{0,12}$/))
  .map(([key, value]) => `${key}=${value}`);

describe("the cookie with the language", () => {
  it("is read back among any others", async () => {
    await fc.assert(
      fc.property(
        fc.array(other),
        language,
        fc.array(other),
        (before, code, after) => {
          const [pair = ""] = languageCookie(code, {
            hostname: "localhost",
            protocol: "http:",
          }).split(";");
          expect(languageInCookie([...before, pair, ...after].join("; "))).toBe(
            code,
          );
        },
      ),
    );
  });

  it("says nothing when it holds no language of the studio", () => {
    expect(languageInCookie("")).toBeUndefined();
    expect(languageInCookie("studio-language=de")).toBeUndefined();
  });

  it("is one for all apps", () => {
    for (const { href } of studioApps) {
      expect(languageCookie("fr", new URL(href))).toContain(
        "; Domain=shikanime.studio; Secure",
      );
    }
  });

  it("stays on the address it was made on anywhere else", () => {
    for (const hostname of ["localhost", "notshikanime.studio", "a.dev"]) {
      expect(
        languageCookie("fr", { hostname, protocol: "https:" }),
      ).not.toMatch(/Domain/);
    }
  });
});
