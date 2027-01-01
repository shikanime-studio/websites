import type { ExifChanges, TagChanges } from "./exif-edit";
import { Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildTiff } from "../../testings/exif";
import { readDirectory, textOf } from "../tiff-directory";
import { AsciiExifType, ExifOffsetTagId } from "./exif";
import { editExif, emptyExif, isLittleExif } from "./exif-edit";

const [Artist, Maker, Lens, Taken] = [0x013b, 0x010f, 0xa434, 0x9003] as const;

/** Long enough to be told from all else, and never the same as another. */
const text = fc.string({
  unit: fc.constantFrom(..."abcdefgh"),
  ...{ minLength: 12, maxLength: 60 },
});

const textTag = (value: string) => {
  const bytes = new TextEncoder().encode(`${value}\0`);
  return { type: AsciiExifType, count: bytes.length, bytes };
};
const change = (value: string | null): TagChanges =>
  new Map([[Artist, value === null ? null : textTag(value)]]);
const onlyMain = (value: string | null): ExifChanges => ({
  ...{ main: change(value), subs: [] },
});

const edit = (tiff: Uint8Array, changes: ExifChanges) =>
  Result.getOrThrow(editExif(tiff, changes));

function tagsAt(tiff: Uint8Array, start: number) {
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  return readDirectory(view, start, { isLittle: isLittleExif(tiff) }).tags;
}
const mainIn = (tiff: Uint8Array) =>
  tagsAt(
    tiff,
    new DataView(tiff.buffer, tiff.byteOffset).getUint32(4, isLittleExif(tiff)),
  );

/** The texts of the first directory, and of the one of the camera. */
function textsIn(tiff: Uint8Array) {
  const main = mainIn(tiff);
  const camera = main.get(ExifOffsetTagId)?.[0];
  const nested = camera === undefined ? undefined : tagsAt(tiff, camera);
  return {
    ...{ artist: textOf(main, Artist), maker: textOf(main, Maker) },
    lens: nested && textOf(nested, Lens),
    taken: nested && textOf(nested, Taken),
    order: [...main.keys()],
  };
}

const camera = fc.record({
  ...{ littleEndian: fc.boolean(), maker: text, lens: text },
  artist: fc.option(text, { nil: undefined }),
});
const built = camera.map((known) => ({
  ...known,
  tiff: buildTiff({
    littleEndian: known.littleEndian,
    entries: [
      { tag: Maker, value: known.maker },
      ...(known.artist === undefined
        ? []
        : [{ tag: Artist, value: known.artist }]),
    ],
    nested: [{ tag: Lens, value: known.lens }],
  }),
}));

const asText = (bytes: Uint8Array) => new TextDecoder("latin1").decode(bytes);

describe("editExif", () => {
  it("changes what it is given, and nothing else", async () => {
    await fc.assert(
      fc.property(
        built,
        fc.array(fc.option(text), { minLength: 1, maxLength: 6 }),
        ({ tiff, maker, lens }, values) => {
          const after = values.reduce<Uint8Array>(
            (bytes, value) => edit(bytes, onlyMain(value)),
            tiff,
          );
          const said = textsIn(after);
          expect(said).toMatchObject({ maker, lens });
          expect(said.artist).toBe(values.at(-1) ?? "");
          expect(said.order).toEqual([...said.order].sort((a, b) => a - b));
        },
      ),
    );
  });

  it("leaves no trace of what was taken out", async () => {
    await fc.assert(
      fc.property(built, text, ({ tiff, artist = "", maker, lens }, added) => {
        fc.pre(![maker, lens].some((one) => one.includes(artist.slice(0, 8))));
        fc.pre(![maker, lens].some((one) => one.includes(added.slice(0, 8))));
        const after = edit(edit(tiff, onlyMain(added)), onlyMain(null));
        expect(asText(after)).not.toContain(added.slice(0, 8));
        if (artist) expect(asText(after)).not.toContain(artist.slice(0, 8));
      }),
    );
  });

  it("does not grow when something changes again and again", async () => {
    await fc.assert(
      fc.property(built, text, ({ tiff }, value) => {
        const once = edit(tiff, onlyMain(value));
        const other = onlyMain([...value].reverse().join(""));
        const often = Array.from({ length: 10 }).reduce<Uint8Array>(
          (bytes) => edit(edit(bytes, other), onlyMain(value)),
          once,
        );
        expect(often).toHaveLength(once.length);
      }),
    );
  });

  it("makes a directory where there is none, and takes it out", async () => {
    await fc.assert(
      fc.property(text, (taken) => {
        const sub = (tags: TagChanges | null): ExifChanges => ({
          main: new Map(),
          subs: [{ pointer: ExifOffsetTagId, how: "part", tags }],
        });
        const made = edit(emptyExif, sub(new Map([[Taken, textTag(taken)]])));
        expect(textsIn(made).taken).toBe(taken);
        const without = edit(made, sub(null));
        expect(textsIn(without).order).toEqual([]);
        expect(asText(without)).not.toContain(taken);
      }),
    );
  });

  it("refuses what is damaged, or changes only what it was given", async () => {
    await fc.assert(
      fc.property(
        ...[built, text, fc.nat(), fc.nat(255)],
        ({ tiff }, value, at, byte) => {
          const hurt = tiff.slice();
          hurt[at % hurt.length] = byte;
          const how = editExif(hurt, onlyMain(value));
          if (Result.isFailure(how)) return;
          const [before, after] = [mainIn(hurt), mainIn(how.success)];
          expect(textOf(after, Artist)).toBe(value);
          expect(after.get(Maker)).toEqual(before.get(Maker));
          expect(after.get(ExifOffsetTagId)).toEqual(
            before.get(ExifOffsetTagId),
          );
        },
      ),
      { numRuns: 500 },
    );
  });
});
