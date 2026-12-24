import type { ImageTaskKind, ImageWorkerTasks } from "./protocol";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ImageWorkerRequestSchema } from "./schema";

const decode = Schema.decodeUnknownOption(ImageWorkerRequestSchema);

const number = fc.double({ noNaN: true });
const text = fc.string();
const shape = { softness: number, inverted: fc.boolean() };
const mask = fc.oneof(
  fc.record({ kind: fc.constant("all") }),
  fc.record({
    ...{ kind: fc.constant("linear"), angle: number, position: number },
    ...shape,
  }),
  fc.record({
    ...{ kind: fc.constant("radial"), x: number, y: number, size: number },
    ...shape,
  }),
);
const overlay = fc.record({
  modules: fc.dictionary(text, fc.dictionary(text, number)),
  opacity: number,
  mask,
});
const photo = {
  file: text.map((name) => new File([], name)),
  mimeType: fc.option(text, { nil: undefined }),
};
const target = fc.constant({
  getFile: () => {},
  createWritable: () => {},
} as unknown as FileSystemFileHandle);

/** One generator per task: a new one does not compile without its own. */
const inputs: {
  [K in ImageTaskKind]: fc.Arbitrary<ImageWorkerTasks[K]["input"]>;
} = {
  exif: fc.record(photo),
  preview: fc.record(photo),
  open: fc.record(photo),
  load: fc.record(photo),
  thumbnail: fc.record({ ...photo, longEdge: number }),
  render: fc.record({
    photo: number,
    overlays: fc.array(overlay, { maxLength: 3 }),
    options: fc.record({ longEdge: number, histogram: fc.boolean() }),
  }),
  unload: fc.record({ photo: number }),
  edit: fc.record({ session: text, id: text, value: fc.oneof(number, text) }),
  save: fc.record({ session: text, target }),
  close: fc.record({ session: text, discard: fc.boolean() }),
};
const kinds = Object.keys(inputs) as ImageTaskKind[];

/** May be left out of a request. */
const optional = new Set(["mimeType", "discard"]);

describe("imageWorkerRequestSchema", () => {
  it.each(kinds)("accepts every %s request, unchanged", async (kind) => {
    await fc.assert(
      fc.property(fc.nat(), inputs[kind], (id, input) => {
        const request = { id, kind, input };
        expect(decode(request)).toMatchObject({ _tag: "Some", value: request });
      }),
    );
  });

  it.each(kinds)("refuses a %s request with a part missing", async (kind) => {
    await fc.assert(
      fc.property(fc.nat(), inputs[kind], (id, input) => {
        for (const key of Object.keys(input)) {
          if (optional.has(key)) continue;
          const rest = Object.entries(input).filter(([name]) => name !== key);
          const request = { id, kind, input: Object.fromEntries(rest) };
          expect(decode(request)._tag).toBe("None");
        }
        expect(decode({ kind, input })._tag).toBe("None");
        expect(decode({ id, kind: `${kind}!`, input })._tag).toBe("None");
      }),
    );
  });

  it("refuses anything else", async () => {
    await fc.assert(
      fc.property(fc.anything(), (value) => {
        expect(decode(value)._tag).toBe("None");
      }),
    );
  });
});
