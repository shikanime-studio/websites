import type { Rpc, RpcGroup } from "effect/rpc";
import { Exit, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyAddedEffect } from "../engine/added/added-effect-fixture";
import { anyGraph } from "../engine/graph/graph-fixture";
import { PhotoParts } from "../engine/graph/people";
import { anyPeople } from "../engine/graph/people-fixture";
import { anyReshape } from "../engine/passes/reshape-fixture";
import { ScopeKinds } from "../engine/scopes/scopes";
import * as errors from "../errors";
import { ImageRpcs } from "./contract";

type Requests = RpcGroup.Rpcs<typeof ImageRpcs>;
type Tag = Requests["_tag"];

const number = fc.double({ noNaN: true, noDefaultInfinity: true });
const text = fc.string();
const shape = { softness: number, inverted: fc.boolean() };
const mask = fc.oneof(
  fc.record({ kind: fc.constant("all" as const) }),
  fc.record({
    ...{ kind: fc.constant("linear" as const), angle: number },
    ...{ position: number, ...shape },
  }),
  fc.record({
    ...{ kind: fc.constant("brush" as const), inverted: fc.boolean() },
    strokes: fc.array(
      fc.record({
        ...{ erase: fc.boolean(), size: number, softness: number },
        points: fc.array(number),
      }),
    ),
  }),
  fc.record({
    ...{ kind: fc.constant("people" as const), inverted: fc.boolean() },
    person: fc.option(fc.nat({ max: 254 })),
    parts: fc.subarray([...PhotoParts]),
  }),
  fc.record({
    ...{ kind: fc.constant("radial" as const), x: number, y: number },
    ...{ size: number, ...shape },
  }),
);
const range = fc.record({
  ...{ hue: number, hueWidth: number },
  ...{ saturationLow: number, saturationHigh: number },
  ...{ brightnessLow: number, brightnessHigh: number },
  ...{ softness: number, inverted: fc.boolean() },
});
const pictureId = fc.stringMatching(/^[0-9a-f]{32}$/);
const pictures = fc.option(fc.dictionary(pictureId, text, { maxKeys: 2 }), {
  nil: undefined,
});
const plainOverlay = fc.record(
  {
    modules: fc.dictionary(text, fc.dictionary(text, number)),
    ...{ opacity: number, mask, range, picture: pictureId },
  },
  { requiredKeys: ["modules", "opacity", "mask"] },
);
const spot = fc.record(
  {
    ...{ x: number, y: number, fromX: number, fromY: number },
    path: fc.array(number),
    ...{ size: number, clone: fc.boolean() },
  },
  { requiredKeys: ["x", "y", "fromX", "fromY", "size", "clone"] },
);
const overlay = fc.oneof(
  plainOverlay,
  fc
    .tuple(plainOverlay, fc.array(spot), anyReshape)
    .map(([plain, spots, reshape]) => ({ ...plain, spots, reshape })),
);
const photo = {
  file: text.map((name) => new File([], name)),
  mimeType: fc.option(text, { nil: undefined }),
};
const target = fc.constant({
  getFile: () => {},
  createWritable: () => {},
} as unknown as FileSystemFileHandle);

/** One generator per request: a new one does not compile without its own. */
const payloads: {
  [K in Tag]: fc.Arbitrary<Rpc.Payload<Extract<Requests, { _tag: K }>>>;
} = {
  gpu: fc.constant(undefined),
  exif: fc.record(photo),
  open: fc.record(photo),
  load: fc.record(photo),
  thumbnail: fc.record({ ...photo, longEdge: number }),
  render: fc.record({
    photo: text,
    overlays: anyGraph(overlay),
    options: fc.record({
      ...{ longEdge: number, histogram: fc.boolean() },
      scopes: fc.option(fc.subarray([...ScopeKinds]), { nil: undefined }),
      maskOf: fc.option(fc.nat(), { nil: undefined }),
      view: fc.option(
        fc.record({
          ...{ scale: number, left: number, top: number },
          ...{ width: number, height: number },
        }),
        { nil: undefined },
      ),
      pictures,
      added: fc.option(fc.array(anyAddedEffect, { maxLength: 2 }), {
        nil: undefined,
      }),
    }),
  }),
  tryEffect: fc.record({ effect: anyAddedEffect }),
  export: fc.record({
    photo: text,
    overlays: anyGraph(overlay),
    options: fc.record({
      type: fc.constantFrom("image/jpeg", "image/webp", "image/png"),
      quality: number,
      longEdge: fc.option(number, { nil: undefined }),
      pictures,
    }),
  }),
  people: fc.record({ photo: text, found: fc.option(anyPeople) }),
  unload: fc.record({ photo: text }),
  edit: fc.record({ session: text, id: text, value: fc.oneof(number, text) }),
  save: fc.record({ session: text, target }),
  close: fc.record({ session: text, discard: fc.boolean() }),
};
const tags = Object.keys(payloads) as Tag[];

/** What the messages between page and worker go through. */
const wireOf = (schema: Schema.Top) =>
  Schema.toCodecJson(schema) as unknown as Schema.Codec<unknown, unknown>;

describe("the contract of the image worker", () => {
  it("has a generator here for every request", () => {
    expect([...ImageRpcs.requests.keys()].sort()).toEqual([...tags].sort());
  });

  it.each(tags)("carries every %s request, unchanged", async (tag) => {
    const wire = wireOf(ImageRpcs.requests.get(tag)!.payloadSchema);
    await fc.assert(
      fc.property(payloads[tag] as fc.Arbitrary<unknown>, (payload) => {
        const sent = Schema.encodeSync(wire)(payload);
        expect(Schema.decodeSync(wire)(sent)).toEqual(payload);
      }),
    );
  });

  it.each(tags)("refuses a %s request with a part missing", async (tag) => {
    const wire = wireOf(ImageRpcs.requests.get(tag)!.payloadSchema);
    await fc.assert(
      fc.property(
        payloads[tag] as fc.Arbitrary<object | undefined>,
        (payload = {}) => {
          // Some ask without saying anything more.
          for (const key of Object.keys(payload)) {
            if (key === "mimeType") continue;
            const rest = Object.entries(payload).filter(
              ([name]) => name !== key,
            );
            const sent = Object.fromEntries(rest);
            expect(Exit.isFailure(Schema.decodeUnknownExit(wire)(sent))).toBe(
              true,
            );
          }
        },
      ),
    );
  });

  it("brings a failure back as the class it was", () => {
    const failures = [
      [new errors.NotOpen({ id: "1" }), "render"],
      [new errors.OutOfGpuMemory(), "load"],
      [new errors.OutOfGpuMemory(), "export"],
      [new errors.NoGpu(), "load"],
      [new errors.EffectRefused({ message: "no" }), "tryEffect"],
      [new errors.EditRefused({ reason: "unknownField" }), "edit"],
      [new errors.PhotoChanged(), "save"],
      [new errors.AlreadyOpen({ file: "a" }), "open"],
    ] as const;
    for (const [error, tag] of failures) {
      const wire = wireOf(ImageRpcs.requests.get(tag)!.errorSchema);
      const sent = structuredClone(Schema.encodeSync(wire)(error));
      const back = Schema.decodeSync(wire)(sent);
      expect(back).toBeInstanceOf(error.constructor);
      expect(back).toEqual(error);
    }
  });
});
