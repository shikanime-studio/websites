import type { Overlay } from "../graph/overlay";
import type { Body, Face } from "../graph/people";
import type { RenderPlugin, ShapePlugin } from "../plugin";
import type { FramedPhoto } from "./framing";
import type { Move } from "./reshape";
import { isActive, paramValues } from "../plugin";
import { shownPlaceOf } from "./reshape";

/** What plugins do to the people in a photo, as moves that bend it. */

type Pair = readonly [number, number];

/** A face where these moves put it. */
export function followedFace(
  face: Face,
  moves: readonly Move[],
  aspect: number,
): Face {
  const to = (place: Pair) => shownPlaceOf(moves, place, aspect);
  const both = ([left, right]: readonly [Pair, Pair]) =>
    [to(left), to(right)] as const;
  return {
    person: face.person,
    ...{ forehead: to(face.forehead), chin: to(face.chin) },
    ...{ eyes: both(face.eyes), nose: both(face.nose) },
    ...{ mouth: both(face.mouth), edge: face.edge.map(to) },
  };
}

/** A body where these moves put it. */
export function followedBody(
  { person, sections }: Body,
  moves: readonly Move[],
  aspect: number,
): Body {
  const to = (place: Pair) => shownPlaceOf(moves, place, aspect);
  return {
    person,
    sections: sections.map(({ part, sides: [left, right] }) => ({
      part,
      sides: [to(left), to(right)],
    })),
  };
}

/** Whether an overlay is for someone. Only its mask of people says for whom. */
const isFor = ({ mask }: Overlay, person: number): boolean =>
  mask.kind !== "people" ||
  mask.person === null ||
  (mask.person === person) !== mask.inverted;

/** The moves of all overlays, from the first to the last. */
export function movesOfShapes(
  overlays: readonly Overlay[],
  plugins: readonly RenderPlugin[],
  { width, height, people }: FramedPhoto,
): readonly Move[] {
  if (!people) return [];
  const aspect = width / height;
  const shapers = plugins.filter(
    (plugin): plugin is ShapePlugin => plugin.kind === "shape",
  );
  const moves: Move[] = [];
  for (const overlay of overlays) {
    for (const plugin of shapers) {
      if (!isActive(plugin, overlay.modules)) continue;
      const values = paramValues(plugin, overlay.modules);
      for (const [name, { default: none }] of Object.entries(plugin.params)) {
        values[name] = none + (values[name]! - none) * overlay.opacity;
      }
      if (plugin.of === "faces") {
        for (const face of people.faces) {
          if (!isFor(overlay, face.person)) continue;
          const now = followedFace(face, moves, aspect);
          moves.push(...plugin.shape(now, values, aspect));
        }
      } else {
        for (const body of people.bodies) {
          if (!isFor(overlay, body.person)) continue;
          const now = followedBody(body, moves, aspect);
          moves.push(...plugin.shape(now, values, aspect));
        }
      }
    }
  }
  return moves;
}
