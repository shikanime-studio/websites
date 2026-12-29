import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { JpegDataView } from "../img";
import * as raf from "./raf";
import { RafCfaHeaderDataView, RafDataView } from "./raf";

const Size = 256;

describe("the parts of a RAF", () => {
  const parts = [
    ["getJpegImage", raf.JpegImageOffset],
    ["getCfaHeader", raf.CfaHeaderOffset],
    ["getCfa", raf.CfaOffset],
  ] as const;

  it.each(parts)(
    "%s gives its bytes exactly when they are there",
    async (get, at) => {
      const position = fc.nat(Size + 8);
      await fc.assert(
        // The file may itself start anywhere in its buffer.
        fc.property(position, position, fc.nat(16), (start, length, lead) => {
          const buffer = new ArrayBuffer(lead + Size);
          const view = new RafDataView(buffer, lead);
          view.setUint32(at, start);
          view.setUint32(at + 4, length);
          const part = view[get]();
          const exists = start > 0 && length > 0 && start + length <= Size;
          expect(part !== null).toBe(exists);
          if (!part) return;
          expect([part.byteOffset, part.byteLength]).toEqual([
            lead + start,
            length,
          ]);
          expect(part instanceof JpegDataView).toBe(get === "getJpegImage");
        }),
        { numRuns: 300 },
      );
    },
  );
});

describe("the tags of a CFA header", () => {
  const known = Object.entries(raf)
    .filter(([name]) => name.endsWith("TagId"))
    .map(([, value]) => value as number);
  const pairs = [
    raf.WhiteBalanceFineTuneTagId,
    raf.FocusPixelTagId,
    raf.DimensionsTagId,
  ] as number[];
  const wide = [
    raf.ClarityTagId,
    raf.ShadowToneTagId,
    raf.HighlightToneTagId,
  ] as number[];

  /** An entry, and what reading it should give: `null` for unknown tags. */
  const entry = fc
    .record({
      tagId: fc.oneof(
        fc.constantFrom(...known),
        fc.nat(0xffff).filter((id) => !known.includes(id)),
      ),
      first: fc.nat(0x7fff),
      second: fc.nat(0xffff),
      text: fc.stringMatching(/^[A-Z ]{0,11}[A-Z]$/),
    })
    .map(({ tagId, first, second, text }) => {
      if (tagId === raf.QualityTagId) {
        const bytes = new TextEncoder().encode(
          text.padEnd(text.length + 2, "\0"),
        );
        return { tagId, bytes, value: text as unknown };
      }
      const bytes = new Uint8Array(4);
      const view = new DataView(bytes.buffer);
      view.setUint16(0, first);
      view.setUint16(2, second);
      const value = pairs.includes(tagId)
        ? [first, second]
        : wide.includes(tagId)
          ? first * 0x10000 + second
          : first;
      return { tagId, bytes, value: known.includes(tagId) ? value : null };
    });

  it("are all read, and those it does not know are stepped over", async () => {
    expect(known.length).toBeGreaterThan(25);
    await fc.assert(
      fc.property(fc.array(entry), (entries) => {
        const size = entries.reduce((sum, e) => sum + 4 + e.bytes.length, 4);
        const view = new RafCfaHeaderDataView(new ArrayBuffer(size));
        view.setUint32(0, entries.length);
        let at = 4;
        for (const { tagId, bytes } of entries) {
          view.setUint16(at, tagId);
          view.setUint16(at + 2, bytes.length);
          new Uint8Array(view.buffer, at + 4).set(bytes);
          at += 4 + bytes.length;
        }
        expect(view.getTagEntries()).toEqual(
          entries
            .filter(({ value }) => value !== null)
            .map(({ tagId, value }) => ({ tagId, value })),
        );
      }),
    );
  });
});
