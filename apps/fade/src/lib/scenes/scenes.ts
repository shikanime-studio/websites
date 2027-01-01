import type { Duration } from "effect";
import type { Layers } from "../shoot/likeness";
import { Schema, Duration as Time } from "effect";

/**
 * The scenes of a shoot: photos that belong together, because they were taken
 * one after the other at the same place.
 */

/** What someone said of a photo that counts more than what Fade finds. */
const MarkSchema = Schema.Struct({
  /** Whether a scene starts with it. Nothing when nobody said. */
  starts: Schema.optionalKey(Schema.Boolean),
  /** What the scene is called that it is in. */
  name: Schema.optionalKey(Schema.NonEmptyString),
});
export type Mark = typeof MarkSchema.Type;
export const MarksSchema = Schema.Record(Schema.String, MarkSchema);
/** By the `mark` of the photos. */
export type Marks = typeof MarksSchema.Type;

/** A photo, as far as scenes go by it. */
export interface Shot {
  readonly key: string;
  /** What is said of it is kept under this, also once its file has changed. */
  readonly mark: string;
  /** When it was taken, in milliseconds. */
  readonly at: number;
  /** What it looks like, once Fade has checked it. */
  readonly look: () => Layers | undefined;
}

export interface Scene {
  /** From one, in the order they were taken. */
  readonly number: number;
  /** What someone called it, if anyone did. */
  readonly name: string | undefined;
  /** In the order they were taken. Never empty. */
  readonly shots: readonly Shot[];
}

export interface SceneLimits {
  /** A pause that is no longer never ends a scene. */
  readonly never: Duration.Duration;
  /** Between the two it takes another look. This ends one without a look. */
  readonly unseen: Duration.Duration;
  /** A pause that is longer always does. */
  readonly always: Duration.Duration;
  /** The least part of two photos that is alike at the same place. */
  readonly alike: number;
  /** How far the colors of the same thing can be apart. */
  readonly color: number;
  /** The same for its brightness, by how bright the whole photo is. */
  readonly brightness: number;
}

type Same = Pick<SceneLimits, "color" | "brightness">;

/** How much of a photo is also somewhere in another one. */
function partIn(a: Layers, b: Layers, same: Same): number {
  const meanOf = ({ brightness }: Layers) =>
    Math.max(
      1,
      brightness.reduce((sum, one) => sum + one, 0) / brightness.length,
    );
  const [light, other] = [meanOf(a), meanOf(b)];
  const found = a.brightness.filter((brightness, i) =>
    b.brightness.some(
      (there, j) =>
        Math.abs(a.red[i]! - b.red[j]!) < same.color &&
        Math.abs(a.blue[i]! - b.blue[j]!) < same.color &&
        Math.abs(brightness / light - there / other) < same.brightness,
    ),
  );
  return found.length / a.brightness.length;
}

/**
 * How much two photos have in common, wherever it is in them: people move in
 * front of a place, and the place stays.
 */
export const inCommon = (a: Layers, b: Layers, same: Same): number =>
  Math.min(partIn(a, b, same), partIn(b, a, same));

/** Whether a scene ends between two photos, if nobody said so. */
function isBreak(before: Shot, after: Shot, limits: SceneLimits): boolean {
  const pause = after.at - before.at;
  if (pause <= Time.toMillis(limits.never)) return false;
  if (pause > Time.toMillis(limits.always)) return true;
  const [a, b] = [before.look(), after.look()];
  if (!a || !b) return pause > Time.toMillis(limits.unseen);
  return inCommon(a, b, limits) < limits.alike;
}

/** The order they were taken in, whatever the order they come in. */
const inTime = (shots: readonly Shot[]): readonly Shot[] =>
  [...shots].sort(
    (a, b) => a.at - b.at || (a.key < b.key ? -1 : Number(a.key > b.key)),
  );

/** Puts each photo of a shoot in one scene. */
export function scenesOf(
  shots: readonly Shot[],
  marks: Marks,
  limits: SceneLimits,
): readonly Scene[] {
  const groups: Shot[][] = [];
  let before: Shot | undefined;
  for (const shot of inTime(shots)) {
    const starts =
      !before || (marks[shot.mark]?.starts ?? isBreak(before, shot, limits));
    if (starts) groups.push([shot]);
    else groups.at(-1)!.push(shot);
    before = shot;
  }
  return groups.map((group, index) => ({
    number: index + 1,
    name: group.map(({ mark }) => marks[mark]?.name).find(Boolean),
    shots: group,
  }));
}

const withMark = (marks: Marks, { mark }: Shot, change: Mark): Marks => ({
  ...marks,
  [mark]: { ...marks[mark], ...change },
});

/** Has a scene start with this photo. */
export const startAt = (marks: Marks, shot: Shot): Marks =>
  withMark(marks, shot, { starts: true });

/** Has the photos of a scene go on with the one before. */
export function joinBefore(marks: Marks, { shots: [first] }: Scene): Marks {
  return first ? withMark(marks, first, { starts: false }) : marks;
}

/** Calls a scene something, or takes its name away again. */
export function renameScene(marks: Marks, scene: Scene, name: string): Marks {
  const isOfScene = new Set(scene.shots.map(({ mark }) => mark));
  const unnamed = Object.fromEntries(
    Object.entries(marks).map(([mark, { name: kept, ...others }]) => [
      mark,
      kept === undefined || isOfScene.has(mark)
        ? others
        : { ...others, name: kept },
    ]),
  );
  const [first] = scene.shots;
  const called = name.trim();
  return first && called ? withMark(unnamed, first, { name: called }) : unnamed;
}

/** Some of the photos on screen that are beside each other in one scene. */
export interface Section {
  readonly scene: Scene;
  /** The place of its first photo in the list, and how many there are. */
  readonly first: number;
  readonly count: number;
}

/** Cuts a list, whose photos are together by scene, into those. */
export function sectionsOf(
  keys: readonly string[],
  sceneOf: ReadonlyMap<string, Scene>,
): readonly Section[] {
  const sections: Section[] = [];
  keys.forEach((key, index) => {
    const scene = sceneOf.get(key);
    const last = sections.at(-1);
    if (!scene) return;
    if (last?.scene === scene)
      sections[sections.length - 1] = { ...last, count: last.count + 1 };
    else sections.push({ scene, first: index, count: 1 });
  });
  return sections;
}
