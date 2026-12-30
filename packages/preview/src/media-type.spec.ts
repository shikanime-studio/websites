import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { kindOf, mediaTypeOf } from "./media-type";

const word = fc.stringMatching(/^[a-z0-9][a-z0-9.-]{0,12}$/);

const Fujifilm = "image/x-fujifilm-raf";
const Sony = "image/x-sony-arw";

describe("mediaTypeOf", () => {
  it("believes what is known, whatever the name", async () => {
    await fc.assert(
      fc.property(fc.string(), word, (name, subtype) => {
        expect(mediaTypeOf(name, `image/${subtype}`)).toBe(`image/${subtype}`);
      }),
    );
  });

  it("goes by the last extension, in any case", async () => {
    await fc.assert(
      fc.property(
        fc.string({ minLength: 1 }),
        fc.constantFrom("raf", "RAF", "arw", "Arw"),
        fc.constantFrom("", undefined, "application/octet-stream"),
        (name, extension, known) => {
          const type = mediaTypeOf(`${name}.${extension}`, known);
          const isSony = extension.toLowerCase() === "arw";
          expect(type).toBe(isSony ? Sony : Fujifilm);
        },
      ),
    );
  });

  it("does not guess", async () => {
    for (const name of ["", "png", ".png", "a.", "a.constructor", "a.b/c"]) {
      expect(mediaTypeOf(name)).toBeUndefined();
    }
    await fc.assert(
      fc.property(fc.string(), (name) => {
        expect(mediaTypeOf(name.replaceAll(".", ""))).toBeUndefined();
      }),
    );
  });
});

describe("kindOf", () => {
  it("knows every format of a family", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom("image", "video", "audio", "text"),
        word,
        fc.constantFrom("", ";charset=utf-8", " ; x=y"),
        (family, subtype, parameter) => {
          fc.pre(![Fujifilm, Sony].includes(`image/${subtype}`));
          expect(kindOf(`${family}/${subtype}${parameter}`)).toBe(family);
        },
      ),
    );
  });

  it("knows the few that go by another name", () => {
    expect(kindOf(Fujifilm)).toBe("raw");
    expect(kindOf(Sony)).toBe("raw");
    expect(kindOf("application/pdf")).toBe("pdf");
    expect(kindOf("application/json")).toBe("text");
    expect(kindOf("application/ld+json")).toBe("text");
    expect(kindOf("application/zip")).toBe("other");
    expect(kindOf(undefined)).toBe("other");
  });
});
