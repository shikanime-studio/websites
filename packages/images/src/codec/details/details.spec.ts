import { Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyMoment, anySaid } from "../../testings/details";
import { buildXmp, xmpStyle } from "../../testings/marks";
import { emptyXmp, setXmp } from "../marks/write-xmp";
import { parseXmp, readXmp } from "../marks/xmp";
import {
  detailsInXmp,
  momentOf,
  NoDetails,
  saysDetails,
  tidyDetails,
  valuesOfDetails,
} from "./details";

const writtenIn = (xml: string) => Result.getOrThrow(parseXmp(xml)).written;
/** A packet with nothing, or one of another app that has a title already. */
const packet = fc.oneof(
  fc.constant(emptyXmp),
  xmpStyle.map((style) => buildXmp({ stars: 3 }, style)),
);

describe("details in XMP", () => {
  it("are read as they were written, and leave the rest", async () => {
    await fc.assert(
      fc.property(packet, anySaid, anySaid, (xml, first, second) => {
        const how = { none: "empty", isInExif: false } as const;
        const write = (before: string, said: typeof first) =>
          Result.getOrThrow(
            setXmp(before, valuesOfDetails(writtenIn(before), said, how)),
          );
        const after = write(write(xml, first), second);
        const all = detailsInXmp(writtenIn(after));
        expect(all).toEqual({
          ...detailsInXmp(writtenIn(xml)),
          ...first,
          ...second,
        });
        const Rating = "http://ns.adobe.com/xap/1.0/Rating";
        expect(Result.getOrThrow(readXmp(after)).get(Rating)).toBe(
          Result.getOrThrow(readXmp(xml)).get(Rating),
        );
        expect(write(after, second)).toBe(after);
      }),
    );
  });

  it("are gone once they are taken out", async () => {
    await fc.assert(
      fc.property(packet, anySaid, (xml, said) => {
        const how = { none: "gone", isInExif: false } as const;
        const write = (before: string, change: typeof said) =>
          Result.getOrThrow(
            setXmp(before, valuesOfDetails(writtenIn(before), change, how)),
          );
        const after = write(write(xml, said), NoDetails);
        expect(detailsInXmp(writtenIn(after))).toEqual({});
      }),
    );
  });
});

describe("tidyDetails", () => {
  it("changes nothing more the second time, and says so", async () => {
    await fc.assert(
      fc.property(anySaid, anySaid, (one, other) => {
        expect(tidyDetails(one)).toEqual(one);
        const all = { ...NoDetails, ...one };
        expect(saysDetails(all, one)).toBe(true);
        const both = { ...all, ...other };
        expect(saysDetails(all, other)).toBe(
          JSON.stringify(both) === JSON.stringify(all),
        );
      }),
    );
  });
});

describe("momentOf", () => {
  it("leaves out the zone, and what is no time", async () => {
    const zone = fc.constantFrom("", "Z", ".25", "+09:00");
    await fc.assert(
      fc.property(anyMoment, zone, (moment, zone) => {
        expect(momentOf(moment + zone)).toBe(moment);
        expect(momentOf(moment.slice(0, 16))).toBe(`${moment.slice(0, 16)}:00`);
        expect(momentOf(moment.slice(0, 10))).toBeUndefined();
      }),
    );
    expect(momentOf("0000-00-00T00:00:00")).toBeUndefined();
  });
});
