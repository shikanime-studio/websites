import { Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyMarks, buildXmp, xmpStyle } from "../../testings/marks";
import { emptyXmp, encodeXmp, fitXmp, setXmp } from "./write-xmp";
import { readXmp } from "./xmp";

const read = (xml: string) => Result.getOrThrow(readXmp(xml));
const packet = fc.oneof(
  fc.constant(emptyXmp),
  fc.tuple(anyMarks, xmpStyle).map((given) => buildXmp(...given)),
);
/** Every character that XML can hold. */
const text = fc.string({
  unit: fc
    .string({ unit: "binary", minLength: 1, maxLength: 1 })
    .filter((char) =>
      /^[\t\n\r\u{20}-\u{FFFD}\u{10000}-\u{10FFFF}]$/u.test(char),
    ),
});
/** Some are in the packets, and one of the prefixes means something else. */
const named = fc.constantFrom(
  { namespace: "http://ns.adobe.com/xap/1.0/", prefix: "xmp", name: "Rating" },
  { namespace: "http://ns.adobe.com/xap/1.0/", prefix: "xmp", name: "Label" },
  { namespace: "http://shikanime.studio/a&b/", prefix: "dc", name: "steps" },
  { namespace: "http://shikanime.studio/c/", prefix: "fade", name: "steps" },
);
const place = fc
  .tuple(named, fc.constantFrom("attribute", "element"))
  .map(([name, kind]) => ({ ...name, kind }) as const);

/** The same title in two languages, as some apps write it. */
const inTwo = (first: string, second: string) =>
  `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${first}</rdf:li><rdf:li xml:lang="fr">${second}</rdf:li></rdf:Alt></dc:title></rdf:Description></rdf:RDF></x:xmpmeta>`;
const word = fc.stringMatching(/^[a-z夢]{1,9}$/);

describe("setXmp for a list", () => {
  it("leaves what a text says in other languages", async () => {
    const title = {
      ...{ namespace: "http://purl.org/dc/elements/1.1/", prefix: "dc" },
      name: "title",
    };
    await fc.assert(
      fc.property(word, word, word, (first, second, typed) => {
        const after = setXmp(inTwo(first, second), [
          { ...title, list: "Alt", items: [typed] },
        ]);
        expect(Result.getOrThrow(after)).toBe(inTwo(typed, second));
      }),
    );
  });
});

describe("setXmp", () => {
  it("sets a value, takes it out, and says all else as before", async () => {
    await fc.assert(
      fc.property(packet, place, text, (before, at, value) => {
        const name = at.namespace + at.name;
        const after = Result.getOrThrow(setXmp(before, [{ ...at, value }]));
        expect(read(after)).toEqual(new Map(read(before)).set(name, value));
        const without = Result.getOrThrow(
          setXmp(after, [{ ...at, value: null }]),
        );
        const others = new Map(read(before));
        others.delete(name);
        expect(read(without)).toEqual(others);
      }),
    );
  });

  it("keeps the room at both ends of a value, and inside it", async () => {
    const room = fc
      .tuple(fc.constantFrom(" ", "\t", "\n", "\r", "\u{A0}"), fc.nat(20_000))
      .map(([char, count]) => char.repeat(count));
    await fc.assert(
      fc.property(place, room, text, room, text, room, (at, ...parts) => {
        const value = parts.join("");
        const after = Result.getOrThrow(setXmp(emptyXmp, [{ ...at, value }]));
        expect(read(after).get(at.namespace + at.name) === value).toBe(true);
      }),
    );
  });

  it("changes nothing but the value that is there", async () => {
    await fc.assert(
      fc.property(packet, place, text, text, (xml, at, first, second) => {
        const set = (before: string, value: string) =>
          Result.getOrThrow(setXmp(before, [{ ...at, value }]));
        const once = set(xml, first);
        expect(set(set(once, second), first)).toBe(once);
      }),
    );
  });

  it("refuses a list, a value that XML can't hold, and a damaged packet", () => {
    const at = { namespace: "http://purl.org/dc/elements/1.1/", prefix: "dc" };
    const xml = buildXmp(
      {},
      {
        ...{ isElement: true, xmp: "xmp", quote: '"', other: "" },
      },
    );
    for (const [before, value] of [
      [xml, { ...at, name: "title", value: "a" }],
      [xml, { ...at, name: "format", value: "\0" }],
      [xml.slice(0, -40), { ...at, name: "format", value: "a" }],
    ] as const) {
      expect(Result.isFailure(setXmp(before, [value]))).toBe(true);
    }
  });
});

describe("fitXmp", () => {
  it("takes as many bytes as it is given, from the room at the end", async () => {
    await fc.assert(
      fc.property(packet, fc.nat(500), fc.nat(700), (xml, more, less) => {
        const { length } = encodeXmp(xml);
        const roomy = Result.getOrThrow(fitXmp(xml, length + more))!;
        expect(encodeXmp(roomy)).toHaveLength(length + more);
        expect(read(roomy)).toEqual(read(xml));
        const small = Result.getOrThrow(fitXmp(roomy, length + more - less));
        // Packets have a line of their own in front of the last tag.
        if (less <= more) {
          expect(encodeXmp(small!)).toHaveLength(length + more - less);
          expect(read(small!)).toEqual(read(xml));
        } else if (less > more + 1) {
          expect(small).toBeNull();
        }
      }),
    );
  });
});
