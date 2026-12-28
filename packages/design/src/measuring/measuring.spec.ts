import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  endedTraces,
  measuringAnswers,
  measuringCookie,
  measuringCookieName,
  measuringInCookie,
  measuringOf,
} from "./measuring";

const answer = fc.constantFrom(...measuringAnswers);
const place = fc.record({
  hostname: fc.oneof(
    fc.domain(),
    fc.constantFrom("shikanime.studio", "fade.shikanime.studio"),
  ),
  protocol: fc.constantFrom("http:", "https:"),
});
const word = fc.stringMatching(/^[a-z\d-]{1,12}$/);

describe("the answer to being recorded", () => {
  it("is read back from its cookie", async () => {
    await fc.assert(
      fc.property(answer, place, (given, where) => {
        const [pair = ""] = measuringCookie(given, where).split(";");
        expect(measuringInCookie(pair)).toBe(given);
      }),
    );
  });

  it("is never yes when the cookie holds anything else", async () => {
    await fc.assert(
      fc.property(fc.string(), (text) => {
        fc.pre(measuringAnswers.every((known) => known !== text));
        expect(measuringOf(text)).toBeUndefined();
      }),
    );
    expect(measuringInCookie(`${measuringCookieName}=`)).toBeUndefined();
    expect(measuringInCookie("")).toBeUndefined();
  });
});

describe("what Mixpanel left", () => {
  it("is ended, and nothing else is", async () => {
    await fc.assert(
      fc.property(
        fc.uniqueArray(word),
        fc.uniqueArray(word),
        place,
        (tokens, others, where) => {
          const traces = tokens.map((token) => `mp_${token}_mixpanel`);
          const header = [...others, ...traces]
            .map((name) => `${name}=x`)
            .join("; ");
          const ended = endedTraces(header, where);
          expect(new Set(ended.map((cookie) => cookie.split("=")[0]))).toEqual(
            new Set(traces),
          );
          expect(ended.every((cookie) => cookie.includes("Max-Age=0"))).toBe(
            true,
          );
        },
      ),
    );
  });
});
