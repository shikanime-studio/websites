import { Schema } from "effect";
import { expect, it } from "vitest";
import { CompanionVersion, ToCompanion, ToPage } from "./messages";
import samples from "./messages.json" with { type: "json" };

/** The program is written in Rust, and reads the same samples in its tests. */

const again = (kind: Schema.Codec<unknown, unknown>, sample: unknown) =>
  Schema.encodeSync(kind)(Schema.decodeUnknownSync(kind)(sample));

it("are the same as those of the program", () => {
  expect(samples.version).toBe(CompanionVersion);
  for (const sample of samples.toPage) {
    expect(again(ToPage, sample)).toEqual(sample);
  }
  for (const sample of samples.toCompanion) {
    expect(again(ToCompanion, sample)).toEqual(sample);
  }
});
