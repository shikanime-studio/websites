import type { Mask, ModuleSettings } from "@shikanime-studio/images";
import type { Blemish } from "@shikanime-studio/people";
import type { Graph, Layer } from "../edits/edit-graph";
import type { PhotoEdits, Stamp } from "../edits/edits";
import { color, crop, light, paramValues } from "@shikanime-studio/images";
import { Effect, Equal } from "effect";
import { isSplit, mapSteps } from "../edits/edit-graph";
import {
  freeName,
  globalLayer,
  GlobalLayerId,
  newMaskOf,
  replaceDraft,
  withParam,
} from "../edits/edits";

/**
 * Making photos look as if they were taken in the light of another. It moves
 * the same sliders as a person would, in a step of its own, so that all of it
 * can be changed or left out after.
 */

/** The sliders that are moved, and how far they go from where they are. */
const Sliders = [
  { plugin: light, param: "exposure", reach: 3, nudge: 0.1 },
  { plugin: light, param: "contrast", reach: 0.4, nudge: 0.03 },
  { plugin: color, param: "temperature", reach: 1, nudge: 0.05 },
  { plugin: color, param: "tint", reach: 1, nudge: 0.05 },
  { plugin: color, param: "saturation", reach: 1, nudge: 0.05 },
] as const;

/** Where each of the sliders is. */
export type Places = readonly number[];

export const placesIn = (modules: ModuleSettings): Places =>
  Sliders.map(({ plugin, param }) => paramValues(plugin, modules)[param]!);

/** What is to look alike: all of the photo, or what is behind the people. */
export const MatchParts = ["whole", "backdrop"] as const;
export type MatchPart = (typeof MatchParts)[number];

/** What the step is called, and a version that came of it. */
export const MatchLabels = {
  whole: "Match colors",
  backdrop: "Match backdrop",
} as const satisfies Record<MatchPart, string>;

/** The step that a match is kept in: what it is called, and where it works. */
export interface MatchStep {
  readonly label: string;
  readonly mask: Mask;
}

const stepFor = (part: MatchPart): MatchStep => ({
  label: MatchLabels[part],
  mask: newMaskOf(part),
});

/** As the camera framed it: people are found in the photo as it was taken. */
export const uncropped = (graph: Graph): Graph =>
  mapSteps(graph, (step) => {
    if (isSplit(step)) return step;
    const { [crop.id]: _, ...modules } = step.modules;
    return { ...step, modules };
  });

/**
 * The step that an earlier match left. It is someone's own once they gave it
 * another name, or other places or colors to work on.
 */
function matchStepOf(graph: Graph, meant: MatchStep): Layer | undefined {
  return graph
    .filter((step): step is Layer => !isSplit(step))
    .reverse()
    .find(
      ({ id, name, mask, range, preset }) =>
        id !== GlobalLayerId &&
        preset === undefined &&
        name === meant.label &&
        range === undefined &&
        Equal.equals(mask, meant.mask),
    );
}

/** Where an earlier match put the sliders, if there was one. */
export const placesOf = (graph: Graph, part: MatchPart): Places =>
  placesIn(matchStepOf(graph, stepFor(part))?.modules ?? {});

/**
 * A graph with a step that has the sliders there, on top of all that was done.
 * With all of them where they start, there is nothing for a step to do. What
 * else someone did in an earlier one stays.
 */
export function withStep(
  graph: Graph,
  places: Places,
  meant: MatchStep,
  newId: () => string,
): Graph {
  const before = matchStepOf(graph, meant);
  const modules = Sliders.reduce(
    (moved, { plugin, param }, i) =>
      withParam(moved, plugin.id, param, places[i]!),
    before?.modules ?? {},
  );
  const isIdle = Object.keys(modules).length === 0;
  if (!before) {
    if (isIdle) return graph;
    const name = freeName(graph, meant.label);
    const { mask } = meant;
    return [...graph, { ...globalLayer, id: newId(), name, mask, modules }];
  }
  return graph.flatMap((step) => {
    if (step !== before) return [step];
    return isIdle ? [] : [{ ...before, visible: true, modules }];
  });
}

/** The same in the step for this part of the photo. */
export const withPlaces = (
  graph: Graph,
  places: Places,
  part: MatchPart,
  newId: () => string,
): Graph => withStep(graph, places, stepFor(part), newId);

/**
 * What a picture looks like in numbers: how bright it is, by how much that
 * differs, how far it is towards red and blue, and how strong colors are.
 */
export type Light = readonly number[];

/** Of every pixel that is not clear. */
export function lightOf({ data }: Pick<Blemish.Picture, "data">): Light {
  let count = 0;
  let [sum, squares, reds, blues, strength] = [0, 0, 0, 0, 0];
  for (let at = 0; at < data.length; at += 4) {
    if (data[at + 3] === 0) continue;
    count++;
    const [r, g, b] = [
      data[at]! / 255,
      data[at + 1]! / 255,
      data[at + 2]! / 255,
    ];
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    sum += y;
    squares += y * y;
    reds += r - y;
    blues += b - y;
    strength += Math.hypot(r - y, b - y);
  }
  if (count === 0) return [0, 0, 0, 0, 0];
  const mean = sum / count;
  const spread = Math.sqrt(Math.max(0, squares / count - mean * mean));
  return [mean, spread, reds / count, blues / count, strength / count];
}

/** How much two of them differ. */
export const farFrom = (a: Light, b: Light): number =>
  Math.hypot(...a.map((value, i) => value - b[i]!));

/** Solves a small set of equations, which has to have one solution. */
function solve(rows: readonly (readonly number[])[]): number[] {
  const left = rows.map((row) => [...row]);
  const size = left.length;
  for (let i = 0; i < size; i++) {
    let pivot = i;
    for (let j = i + 1; j < size; j++) {
      if (Math.abs(left[j]![i]!) > Math.abs(left[pivot]![i]!)) pivot = j;
    }
    [left[i], left[pivot]] = [left[pivot]!, left[i]!];
    for (let j = 0; j < size; j++) {
      if (j === i) continue;
      const factor = left[j]![i]! / left[i]![i]!;
      for (let k = i; k <= size; k++) left[j]![k]! -= factor * left[i]![k]!;
    }
  }
  return left.map((row, i) => row[size]! / row[i]!);
}

/** Rounds of looking at what each slider does. Mostly fewer are needed. */
const MostRounds = 10;
/** A difference that no one sees. */
const NearEnough = 0.004;
/** A round that brings less, as a part of the difference, has stalled. */
const LeastGain = 0.03;
/** Steps from bold to careful, for where a bold one misses. */
const Care = [1e-5, 1e-3, 1e-2, 1e-1];
/**
 * How far to move each slider to see what it does, in nudges. A color that is
 * full already doesn't show what more of a slider does. So where it stalls, it
 * looks the other way and further, before it gives up.
 */
const Looks = [1, -8, 8, -1];

/** What a slider can do. */
const specOf = (plugin: (typeof Sliders)[number]["plugin"], param: string) =>
  Object.entries(plugin.params).find(([name]) => name === param)![1];

/** The nearest place that a slider has, not too far from where it was. */
const kept = (value: number, from: number, i: number): number => {
  const { plugin, param, reach } = Sliders[i]!;
  const { min, max, step } = specOf(plugin, param);
  const near = Math.max(from - reach, Math.min(from + reach, value));
  const place = Math.round(near / step) * step;
  return Number(Math.max(min, Math.min(max, place)).toFixed(4));
};

/**
 * Which of those it looks with first. Where brighter shows nothing, it would
 * darken a photo with tint alone, and be stuck there. So if it is not good
 * enough, it starts again with a look the other way.
 */
const FirstLooks = [0, 1];
/** What may be left of the difference without another start. */
const GoodEnough = 0.15;

/** Where the sliders are, what the photo looks like, and how far off that is. */
interface Try {
  readonly places: Places;
  readonly now: Light;
  readonly far: number;
}

type Drawn<E, R> = (places: Places) => Effect.Effect<Light, E, R>;

const productOf = (a: Light, b: Light) =>
  a.reduce((sum, value, k) => sum + value * b[k]!, 0);

/** How far to move each slider to get what is missing, bold or careful. */
const movesFor = (
  effects: readonly Light[],
  missing: Light,
  care: number,
): readonly number[] =>
  solve(
    effects.map((effect, i) => [
      ...effects.map(
        (other, j) => productOf(effect, other) + (i === j ? care : 0),
      ),
      productOf(effect, missing),
    ]),
  );

/** What each slider does to the picture from here, for a nudge of its own. */
const effectsAt = <E, R>(
  { places, now }: Try,
  nudges: readonly number[],
  drawn: Drawn<E, R>,
): Effect.Effect<readonly Light[], E, R> =>
  Effect.forEach(nudges, (nudge, i) =>
    Effect.map(
      drawn(places.map((place, j) => (j === i ? place + nudge : place))),
      (then) => then.map((value, k) => value - now[k]!),
    ),
  );

/** One move of all sliders, the boldest that helps. Or none, if none does. */
const step = Effect.fnUntraced(function* <E, R>(
  from: Try,
  start: Places,
  look: number,
  wanted: Light,
  drawn: Drawn<E, R>,
): Effect.fn.Return<Try, E, R> {
  const nudges = Sliders.map(({ nudge }) => nudge * look);
  const effects = yield* effectsAt(from, nudges, drawn);
  const missing = wanted.map((value, k) => value - from.now[k]!);
  for (const care of Care) {
    const moves = movesFor(effects, missing, care);
    const places = from.places.map((place, i) =>
      kept(place + moves[i]! * nudges[i]!, start[i]!, i),
    );
    const now = yield* drawn(places);
    const far = farFrom(now, wanted);
    if (far < from.far) return { places, now, far };
  }
  return from;
});

/** Goes on from the start until nothing helps, with this one of `Looks` first. */
const tryFrom = Effect.fnUntraced(function* <E, R>(
  first: number,
  start: Try,
  wanted: Light,
  drawn: Drawn<E, R>,
): Effect.fn.Return<Try, E, R> {
  let at = start;
  let look = first;
  let stalls = 0;
  for (let round = 0; round < MostRounds && at.far > NearEnough; round++) {
    const before = at.far;
    at = yield* step(at, start.places, Looks[look]!, wanted, drawn);
    if (before - at.far >= before * LeastGain) {
      stalls = 0;
      continue;
    }
    if (++stalls === Looks.length) break;
    look = (look + 1) % Looks.length;
  }
  return at;
});

/**
 * Where the sliders make a photo look most like `wanted`. `drawn` tells what it
 * looks like with them somewhere. Never worse than where they started.
 */
export const matchLight = Effect.fnUntraced(function* <E, R>(
  start: Places,
  wanted: Light,
  drawn: Drawn<E, R>,
) {
  const now = yield* drawn(start);
  const from: Try = { places: start, now, far: farFrom(now, wanted) };
  let best = from;
  for (const first of FirstLooks) {
    const next = yield* tryFrom(first, from, wanted, drawn);
    if (next.far < best.far) best = next;
    if (best.far <= Math.max(NearEnough, from.far * GoodEnough)) break;
  }
  return best.places;
});

/** A new version of a photo with that step. */
export const moveTo = (
  edits: PhotoEdits,
  places: Places,
  part: MatchPart,
  stamp: Stamp,
): PhotoEdits =>
  replaceDraft(
    edits,
    withPlaces(edits.draft, places, part, stamp.id),
    MatchLabels[part],
    stamp,
  );
