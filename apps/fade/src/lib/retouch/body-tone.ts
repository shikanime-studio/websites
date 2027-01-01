import type { FoundPeople } from "@shikanime-studio/images/people";
import type { Blemish } from "@shikanime-studio/people";
import type { Graph } from "../edits/edit-graph";
import type { PhotoEdits, Stamp } from "../edits/edits";
import type { BodyTonePolicy } from "../policy";
import type { Light, MatchStep, Places } from "../shoot/match";
import { coverOfPeople } from "@shikanime-studio/images/people";
import { Array, Effect } from "effect";
import { replaceDraft } from "../edits/edits";
import { onlyWhere } from "../people/only-where";
import { farFrom, lightOf, matchLight, withStep } from "../shoot/match";

/**
 * Brings the skin of everyone's body to the color of their own face: a tan
 * line, a cold light on the arms, or makeup that ends at the jaw. Each gets a
 * step of their own, with sliders that can be changed after.
 */

/** What the steps are called, and a version that came of it. */
export const BodyToneLabel = "Match body to face";

/** The places of one body, for the step that it has. */
export interface BodyTone {
  readonly person: number;
  readonly places: Places;
}

/** Where a step that does nothing has its sliders. */
const Nowhere: Places = [0, 0, 0, 0, 0];

/** The step of one of them. Someone who is alone needs no number. */
const stepOf = (person: number, count: number): MatchStep => ({
  label: count > 1 ? `${BodyToneLabel} ${person + 1}` : BodyToneLabel,
  mask: {
    ...{ kind: "people", person: count > 1 ? person : null },
    ...{ parts: ["body"], inverted: false },
  },
});

/** A graph with those steps. Of who needs none, an earlier one goes. */
export const withTones = (
  graph: Graph,
  tones: readonly BodyTone[],
  count: number,
  newId: () => string,
): Graph =>
  tones.reduce(
    (changed, { person, places }) =>
      withStep(changed, places, stepOf(person, count), newId),
    graph,
  );

/** A new version of a photo with them. */
export const toneBodies = (
  edits: PhotoEdits,
  tones: readonly BodyTone[],
  count: number,
  stamp: Stamp,
): PhotoEdits =>
  replaceDraft(
    edits,
    withTones(edits.draft, tones, count, stamp.id),
    BodyToneLabel,
    stamp,
  );

/**
 * The color of someone's skin, or nothing where too little of it shows. How much
 * it varies is left out: that is the shape of a face, or of an arm.
 */
export function skinLight(
  picture: Blemish.Picture,
  people: FoundPeople,
  sought: { readonly person: number; readonly part: "face" | "body" },
  { leastSkin }: BodyTonePolicy,
): Light | null {
  const { width, height } = people;
  const { person, part } = sought;
  const cover = coverOfPeople(people, { person, parts: [part] });
  const skin = onlyWhere(picture, { width, height, cover });
  let shown = 0;
  for (let at = 3; at < skin.data.length; at += 4) {
    if (skin.data[at]! > 0) shown++;
  }
  if (shown === 0 || shown < leastSkin * picture.width * picture.height) {
    return null;
  }
  const [bright, , reds, blues] = lightOf(skin);
  return [bright!, 0, reds!, blues!, 0];
}

/** What a body is to look like: the color of the face, a little in its shade. */
export function wantedOf(
  face: Light,
  body: Light,
  { brightness }: BodyTonePolicy,
): Light {
  const bright = body[0]! + (face[0]! - body[0]!) * brightness;
  // Skin has as much less color as it has less light.
  const share = face[0]! > 0 ? bright / face[0]! : 1;
  return [bright, 0, face[2]! * share, face[3]! * share, 0];
}

/** Draws the photo with these steps, and nothing of an earlier press. */
type Drawn<E, R> = (
  tones: readonly BodyTone[],
) => Effect.Effect<Blemish.Picture, E, R>;

/**
 * Where the sliders go for everyone whose face and body show. Contrast and
 * saturation stay: nothing that is measured here tells them apart from the rest.
 */
export const findTones = Effect.fnUntraced(function* <E, R>(
  people: FoundPeople,
  drawn: Drawn<E, R>,
  policy: BodyTonePolicy,
): Effect.fn.Return<readonly BodyTone[], E, R> {
  const everyone = Array.makeBy(people.count, (person) => person);
  const before = yield* drawn(
    everyone.map((person) => ({ person, places: Nowhere })),
  );
  const found = everyone.flatMap((person) => {
    const face = skinLight(before, people, { person, part: "face" }, policy);
    const body = skinLight(before, people, { person, part: "body" }, policy);
    return face && body
      ? [{ person, body, wanted: wantedOf(face, body, policy) }]
      : [];
  });
  return yield* Effect.forEach(found, ({ person, body, wanted }) => {
    if (farFrom(body, wanted) <= policy.nearEnough) {
      return Effect.succeed({ person, places: Nowhere });
    }
    const look = ([exposure, , temperature, tint]: Places) =>
      Effect.map(
        drawn([{ person, places: [exposure!, 0, temperature!, tint!, 0] }]),
        (picture) =>
          skinLight(picture, people, { person, part: "body" }, policy) ?? body,
      );
    return Effect.map(matchLight(Nowhere, wanted, look), (places) => ({
      ...{ person, places },
    }));
  });
});
