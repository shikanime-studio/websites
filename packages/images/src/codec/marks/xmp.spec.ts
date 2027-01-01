import { Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyMarks, buildXmp, xmpStyle } from "../../testings/marks";
import { decodeXmp, parseXmp, readXmp } from "./xmp";

const Rdf = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";
const within = (inside: string, more = "") =>
  `<r:RDF xmlns:r="${Rdf}" xmlns:a="a:"><r:Description${more}>${inside}</r:Description></r:RDF>`;
const packet = fc.tuple(anyMarks, xmpStyle).map((given) => buildXmp(...given));

/** Every character that XML can hold. */
const text = fc.string({
  unit: fc
    .string({ unit: "binary", minLength: 1, maxLength: 1 })
    .filter((char) =>
      /^[\t\n\r\u{20}-\u{FFFD}\u{10000}-\u{10FFFF}]$/u.test(char),
    ),
});

describe("readXmp", () => {
  it("reads a text back that had to be escaped", async () => {
    await fc.assert(
      fc.property(text, fc.boolean(), (value, isHex) => {
        const written = Array.from(value, (char) => {
          const code = char.codePointAt(0)!;
          return `&#${isHex ? `x${code.toString(16)}` : code};`;
        }).join("");
        const values = Result.getOrThrow(
          readXmp(within("", ` a:b="${written}"`)),
        );
        expect(values.get("a:b")).toBe(value);
      }),
    );
  });

  it("takes only room, comments and instructions around a packet", async () => {
    const skipped = fc
      .array(
        fc.constantFrom(" ", "\n", "\0", "<!---->", "<!-- a -->", "<?a b?>"),
      )
      .map((parts) => parts.join(""));
    const char = fc.constantFrom("a", "!", "-", "?", "é");
    await fc.assert(
      fc.property(skipped, skipped, char, (before, after, more) => {
        const whole = within("", ` a:b="1"`);
        const isRead = (xml: string) => Result.isSuccess(readXmp(xml));
        expect(isRead(before + whole + after)).toBe(true);
        expect(isRead(before + whole + more + after)).toBe(false);
        expect(isRead(before + more + whole + after)).toBe(false);
      }),
    );
  });

  it("believes nothing of a packet that is cut", async () => {
    await fc.assert(
      fc.property(packet, fc.nat(), (whole, cut) => {
        const end = whole.lastIndexOf("</x:xmpmeta>") + "</x:xmpmeta>".length;
        const part = whole.slice(0, cut % end);
        expect(Result.isFailure(readXmp(part))).toBe(true);
      }),
    );
  });

  it("never throws, whatever became of a packet", async () => {
    const damage = fc.record({
      at: fc.nat(),
      length: fc.nat(20),
      put: fc.constantFrom("", "<", ">", '"', "&", "/", "\0", "<!DOCTYPE x>"),
    });
    await fc.assert(
      fc.property(packet, damage, (whole, { at, length, put }) => {
        const start = at % whole.length;
        const hurt = whole.slice(0, start) + put + whole.slice(start + length);
        expect(() => readXmp(hurt)).not.toThrow();
      }),
    );
  });

  it.each([
    ["nothing", ""],
    ["words", "words"],
    ["words around it", `${within("")}words`],
    ["two of them", within("") + within("")],
    ["tags that cross", within("<a:b><a:c></a:b></a:c>")],
    ["a prefix that nobody declared", within("<b:c>1</b:c>")],
    ["an entity of its own", within("<a:b>&lol;</a:b>")],
    ["a document type", `<!DOCTYPE a [<!ENTITY b "c">]>${within("")}`],
    ["a character that XML can't hold", within("<a:b>&#0;</a:b>")],
    ["a value said twice", within("<a:b>1</a:b>", ' a:b="2"')],
    ["an attribute said twice", within("", ' a:b="1" a:b="1"')],
    ["an attribute without quotes", within("", " a:b=1")],
    ["too many tags in tags", within("<a:b>".repeat(99) + "</a:b>".repeat(99))],
    ["more than a packet can be", within(" ".repeat(33 * 1024 * 1024))],
  ])("refuses %s", (_, xml) => {
    expect(Result.isFailure(readXmp(xml))).toBe(true);
  });
});

describe("parseXmp", () => {
  it("reads no more than it is told to", async () => {
    const xml = "<a></a>";
    await fc.assert(
      fc.property(fc.nat(2 * xml.length), (longest) => {
        const read = parseXmp(xml, { longest });
        expect(Result.isSuccess(read)).toBe(xml.length <= longest);
      }),
    );
  });
});

describe("decodeXmp", () => {
  it("takes text, and nothing else", async () => {
    await fc.assert(
      fc.property(fc.uint8Array(), (bytes) => {
        const read = decodeXmp(bytes);
        if (Result.isFailure(read)) return;
        const back = new Uint8Array(new TextEncoder().encode(read.success));
        expect(back).toEqual(new Uint8Array(bytes));
      }),
    );
  });
});
