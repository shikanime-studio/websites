import type { PeopleMask } from "@shikanime-studio/images";
import type { Graph, Layer, PeopleEdit } from "../edits/edit-graph";
import { isSplit } from "../edits/edit-graph";
import { presetLookOf } from "../edits/preset-step";

/**
 * What was done to the people of a photo, for those of any other. Fade finds
 * them there by itself, so a mask of people suits every photo. One that someone
 * painted does not.
 */

/** Numbers of people are of one photo: what was done to one is for all. */
const forAll = (mask: PeopleMask): PeopleMask => ({ ...mask, person: null });

const editOf = (layer: Layer): readonly PeopleEdit[] => {
  const { name, mask, modules, opacity, range, picture } = layer;
  const look = presetLookOf(modules);
  // What needs a picture was made for one photo.
  const isForOne = mask.kind !== "people" || picture !== undefined;
  if (isForOne || Object.keys(look).length === 0) return [];
  return [
    {
      name,
      mask: forAll(mask),
      modules: look,
      opacity,
      ...(range && { range }),
    },
  ];
};

/** What tells two of them apart: the part of people, and what it changes. */
export const peopleKeyOf = ({ mask, modules }: PeopleEdit): string =>
  JSON.stringify([
    mask.kind === "people" && [mask.parts, mask.inverted],
    Object.keys(modules).sort(),
  ]);

/**
 * In the order they are drawn, with those of the preset that the photo has. Of
 * the same thing done to two people, the last counts, or all would get both.
 */
export function peopleLookOf(graph: Graph): readonly PeopleEdit[] {
  const edits = graph.flatMap((step) => {
    if (isSplit(step) || !step.visible) return [];
    const given = (step.people ?? []).map((edit) => ({
      ...edit,
      opacity: edit.opacity * step.opacity,
    }));
    return [...given, ...editOf(step)];
  });
  return [...new Map(edits.map((edit) => [peopleKeyOf(edit), edit])).values()];
}
