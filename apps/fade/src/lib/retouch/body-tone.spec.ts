import type { FoundPeople } from "@shikanime-studio/images/people";
import type { Places } from "../shoot/match";
import type { BodyTone } from "./body-tone";
import color from "@shikanime-studio/effects/own/color";
import light from "@shikanime-studio/effects/own/light";
import { applyColor } from "@shikanime-studio/effects/testings/drawing";
import { PhotoParts } from "@shikanime-studio/images/people";
import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { drawPicture } from "../../testings/picture";
import { PAGE_POLICY } from "../config";
import { createEdits, setParam, systemStamp } from "../edits/edits";
import { farFrom } from "../shoot/match";
import { findTones, skinLight, toneBodies, wantedOf } from "./body-tone";

const policy = PAGE_POLICY.bodyTone;
type Rgb = readonly [number, number, number];
/** A face over a body, for each column. Either may not show. */
interface Column {
  readonly face: Rgb | null;
  readonly body: Rgb | null;
}

/** Cells from the top: what is behind them, a face, and a body. */
const Rows = [null, "face", "body"] as const;
const Side = 4;

function peopleOf(columns: readonly Column[]): FoundPeople {
  const [width, height] = [columns.length * Side, Rows.length * Side];
  const parts = new Uint8Array(width * height * PhotoParts.length);
  const people = new Uint8Array(width * height);
  for (let at = 0; at < people.length; at++) {
    const person = Math.floor((at % width) / Side);
    const row = Rows[Math.floor(at / width / Side)];
    const part = row && columns[person]![row] ? row : "backdrop";
    parts[PhotoParts.indexOf(part) * people.length + at] = 255;
    people[at] = person;
  }
  return {
    ...{ width, height, count: columns.length, people, parts },
    ...{ outlines: [], faces: [], bodies: [] },
  };
}

/** What Fade's own sliders make of a color, on the processor. */
const moved = (rgb: Rgb, places: Places): Rgb => {
  const [exposure, contrast, temperature, tint, saturation] = places;
  const toned = applyColor(
    light,
    { exposure: exposure!, contrast: contrast! },
    [rgb[0] / 255, rgb[1] / 255, rgb[2] / 255],
  );
  const [r, g, b] = applyColor(
    color,
    { temperature: temperature!, tint: tint!, saturation: saturation! },
    toned,
  );
  return [r * 255, g * 255, b * 255];
};

const drawn = (columns: readonly Column[], tones: readonly BodyTone[]) =>
  drawPicture(columns.length, Rows.length, (x, y) => {
    const person = Math.floor(x);
    const row = Rows[Math.floor(y)];
    const own = row && columns[person]![row];
    if (!own) return [90, 120, 150];
    const tone = tones.find((one) => one.person === person);
    return row === "body" && tone ? moved(own, tone.places) : own;
  });

const skinColor = fc
  .tuple(
    fc.integer({ min: 110, max: 225 }),
    fc.double({ min: 0.65, max: 0.85, noNaN: true }),
    fc.double({ min: 0.7, max: 0.95, noNaN: true }),
  )
  .map(([red, green, blue]): Rgb => [red, red * green, red * green * blue]);
const column = fc.record<Column>({
  face: fc.option(skinColor, { freq: 4 }),
  body: fc.option(skinColor, { freq: 4 }),
});
const columns = fc.array(column, { minLength: 1, maxLength: 3 });

const tonesOf = (all: readonly Column[]) =>
  Effect.runPromise(
    findTones(
      peopleOf(all),
      (tones) => Effect.sync(() => drawn(all, tones)),
      policy,
    ),
  );

describe("findTones", () => {
  it("brings each body to its own face, and looks at no one else", async () => {
    await fc.assert(
      fc.asyncProperty(columns, async (all) => {
        const people = peopleOf(all);
        const tones = await tonesOf(all);
        expect(tones.map(({ person }) => person)).toEqual(
          all.flatMap(({ face, body }, at) => (face && body ? [at] : [])),
        );
        const lightAt = (
          person: number,
          part: "face" | "body",
          given: readonly BodyTone[],
        ) => skinLight(drawn(all, given), people, { person, part }, policy)!;
        for (const { person, places } of tones) {
          const body = lightAt(person, "body", []);
          const wanted = wantedOf(lightAt(person, "face", []), body, policy);
          const left = farFrom(lightAt(person, "body", tones), wanted);
          expect(left).toBeLessThanOrEqual(
            Math.max(0.02, farFrom(body, wanted) * 0.3),
          );
          expect([places[1], places[4]]).toEqual([0, 0]);
        }
      }),
      { numRuns: 30 },
    );
  });

  it("has nothing to do for a body that is like its face", async () => {
    await fc.assert(
      fc.asyncProperty(skinColor, async (rgb) => {
        const [tone] = await tonesOf([{ face: rgb, body: rgb }]);
        expect(tone?.places.every((place) => place === 0)).toBe(true);
      }),
    );
  });
});

describe("toneBodies", () => {
  const place = fc.double({ min: 0.05, max: 0.5, noNaN: true });
  const places = fc
    .tuple(place, place, place)
    .map(([a, b, c]): Places => [a, 0, b, c, 0]);

  it("is a step for each, which the next press moves", async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.tuple(places, places), { minLength: 1, maxLength: 4 }),
        (pairs) => {
          const count = pairs.length;
          const press = (edits: ReturnType<typeof createEdits>, turn: 0 | 1) =>
            toneBodies(
              edits,
              pairs.map((pair, person) => ({ person, places: pair[turn] })),
              count,
              systemStamp,
            );
          const edits = createEdits(systemStamp);
          const first = press(edits, 0);
          expect(first.draft).toHaveLength(1 + count);
          expect(first.draft.slice(1)).toMatchObject(
            pairs.map((_, person) => ({
              mask: { parts: ["body"], person: count > 1 ? person : null },
            })),
          );
          // What someone added to a step of theirs stays in it.
          const own = setParam(first, first.draft[1]!.id, "grain", "amount", 1);
          const second = press(own, 1);
          expect(second.draft.map(({ id }) => id)).toEqual(
            first.draft.map(({ id }) => id),
          );
          expect(second.draft[1]).toMatchObject({
            modules: { grain: { amount: 1 } },
          });
        },
      ),
    );
  });
});
