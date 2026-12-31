import type { OwnEffect } from "../effects/own-effects";
import type { Preset } from "../presets/presets";
import { ContentSchema } from "@shikanime-studio/fade-sdk/shared-module";
import { Option, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { checksOf } from "./checks";
import { listedFrom } from "./listed-from";
import { sendableOf } from "./sendable";
import { faultsOfSettings } from "./settings-faults";

const isFromElsewhere = fc.boolean();
const line = fc.string({ minLength: 1, maxLength: 20 });
const settings = fc.dictionary(
  fc.constantFrom("light", "lens", "nothing"),
  fc.dictionary(
    fc.constantFrom("contrast", "exposure", "nothing"),
    fc.integer({ min: -9, max: 9 }),
    { noNullPrototype: true },
  ),
  { noNullPrototype: true },
);
const effect: fc.Arbitrary<OwnEffect> = fc
  .record({ key: fc.uuid(), source: line, isFromElsewhere })
  .map(({ key, source, isFromElsewhere }) => ({
    ...{ key, source, addedAt: 0 },
    ...(isFromElsewhere && { origin: { id: "swirl", source } }),
  }));
const preset: fc.Arbitrary<Preset> = fc
  .record({ id: fc.uuid(), name: line, modules: settings, isFromElsewhere })
  .map(({ isFromElsewhere, ...preset }) => ({
    ...preset,
    ...(isFromElsewhere && { origin: "teal" }),
  }));

const isContent = (content: unknown) =>
  Option.isSome(Schema.decodeUnknownOption(ContentSchema)(content));

describe("what someone can share", () => {
  it("is all that they made, under the id that it has here", async () => {
    await fc.assert(
      fc.property(fc.array(effect), fc.array(preset), (effects, presets) => {
        const mine = [
          ...presets.filter(({ origin }) => !origin).map(({ id }) => id),
          ...effects.filter(({ origin }) => !origin).map(({ key }) => key),
        ];
        const sendable = sendableOf(effects, presets);
        expect(sendable.map(({ id }) => id)).toEqual(mine);
      }),
    );
  });

  it("is only checked as good when the server would take it", async () => {
    await fc.assert(
      fc.property(fc.array(preset), (presets) => {
        for (const { content } of sendableOf([], presets)) {
          const isGood = checksOf(content, "made").every(
            ({ state }) => state === "done",
          );
          const fits =
            content._tag === "preset" &&
            faultsOfSettings(content.modules).length === 0;
          expect(isGood).toBe(isContent(content) && fits);
        }
      }),
    );
  });

  it("names every module that is in the way", async () => {
    await fc.assert(
      fc.property(settings, (modules) => {
        const named = checksOf({ _tag: "preset", modules }, "made").flatMap(
          ({ modules }) => modules,
        );
        const faults = faultsOfSettings(modules).flatMap((fault) =>
          fault._tag === "empty" ? [] : [fault.module],
        );
        expect([...named].sort()).toEqual([...faults].sort());
      }),
    );
  });

  it("waits for an effect until it draws", async () => {
    await fc.assert(
      fc.property(
        line,
        fc.constantFrom("failed" as const, "made" as const, "waiting" as const),
        (source, making) => {
          const checks = checksOf({ _tag: "effect", source }, making);
          const isGood = checks.every(({ state }) => state === "done");
          expect(isGood).toBe(making === "made");
        },
      ),
    );
  });

  it("is listed with the sliders where its author left them", async () => {
    const shown = fc.dictionary(line, fc.integer());
    await fc.assert(
      fc.property(fc.uuid(), line, shown, (module, source, shown) => {
        const words = { name: "A", author: "B", about: "C", tags: [] };
        const content = { _tag: "effect", source, shown } as const;
        expect(listedFrom({ module, words, content })).toMatchObject({
          ...{ id: module, _tag: "effect", source, shown },
        });
      }),
    );
  });
});
