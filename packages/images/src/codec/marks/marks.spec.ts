import { Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyMarks, buildXmp, saidOf, xmpStyle } from "../../testings/marks";
import {
  eitherMarks,
  marksOfExif,
  marksOfXmp,
  RatingPercentTagId,
  RatingTagId,
} from "./marks";

describe("marksOfXmp", () => {
  it("reads marks however an app writes them", async () => {
    await fc.assert(
      fc.property(anyMarks, xmpStyle, (marks, style) => {
        expect(marksOfXmp(buildXmp(marks, style))).toEqual(
          Result.succeed(saidOf(marks)),
        );
      }),
    );
  });

  it("takes a rating of -1 for rejected, whatever the flag says", async () => {
    await fc.assert(
      fc.property(anyMarks, xmpStyle, ({ flag }, style) => {
        const xmp = buildXmp({ stars: 5, ...(flag && { flag }) }, style)
          .replace(`:Rating>5<`, ":Rating>-1<")
          .replace(/:Rating=(["'])5/, ":Rating=$1-1");
        expect(marksOfXmp(xmp)).toEqual(Result.succeed({ flag: "rejected" }));
      }),
    );
  });
});

describe("marksOfExif", () => {
  it("only ever gives stars that there are", async () => {
    const value = fc.oneof(fc.integer({ min: -9, max: 200 }), fc.string());
    await fc.assert(
      fc.property(value, value, (rating, percent) => {
        const tags = new Map<number, unknown>([
          [RatingTagId, rating],
          [RatingPercentTagId, percent],
        ]);
        const isStars =
          typeof rating === "number" && rating >= 0 && rating <= 5;
        const { stars } = marksOfExif(tags);
        if (typeof rating === "number") {
          expect(stars).toBe(isStars ? rating : undefined);
        } else {
          expect([undefined, 0, 1, 2, 3, 4, 5]).toContain(stars);
        }
      }),
    );
  });

  it.each([
    [0, 0],
    [1, 1],
    [25, 2],
    [50, 3],
    [75, 4],
    [99, 5],
  ])("takes %i percent for %i stars, as Windows does", (percent, stars) => {
    expect(marksOfExif(new Map([[RatingPercentTagId, percent]]))).toEqual({
      stars,
    });
  });
});

describe("eitherMarks", () => {
  it("goes by the first, and by the second where that is silent", async () => {
    await fc.assert(
      fc.property(anyMarks, anyMarks, (first, second) => {
        const { stars, flag } = eitherMarks(first, second);
        expect(stars).toBe(first.stars ?? second.stars);
        expect(flag).toBe(first.flag ?? second.flag);
      }),
    );
  });
});
