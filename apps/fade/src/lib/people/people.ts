import type {
  FoundPeople,
  Graph,
  Overlay,
  PeoplePart,
  RenderPlugin,
} from "@shikanime-studio/images";
import { HandParts, isActive, overlaysOf } from "@shikanime-studio/images";
import { findPlugin } from "../plugins/plugins";

/** The id of the plugin that finds people, as Settings knows it. */
export const PeoplePluginId = "people";

/** What a plugin changes the shape of. */
type Shaped = Extract<RenderPlugin, { kind: "shape" }>["of"];

/** Whether any of these modules changes the shape of these, once found. */
const changes = (modules: Overlay["modules"], what: readonly Shaped[]) =>
  Object.keys(modules).some((id) => {
    const plugin = findPlugin(id);
    return (
      plugin?.kind === "shape" &&
      what.includes(plugin.of) &&
      isActive(plugin, modules)
    );
  });

/** Whether any of these modules goes by where people are. */
const looksAtPeople = (modules: Overlay["modules"]) =>
  Object.keys(modules).some((id) => {
    const plugin = findPlugin(id);
    return (
      plugin?.kind === "pass" &&
      plugin.looksAtPeople === true &&
      isActive(plugin, modules)
    );
  });

/** Whether anything goes by who is in the photo, or by what of them is where. */
export const usesPeople = (overlays: Graph): boolean =>
  overlaysOf(overlays).some(
    ({ mask, modules }) =>
      mask.kind === "people" ||
      looksAtPeople(modules) ||
      changes(modules, ["faces", "bodies"]),
  );

/** Whether their bodies have to be found as well, which takes one more model. */
export const usesBodies = (overlays: Graph): boolean =>
  overlaysOf(overlays).some(({ modules }) => changes(modules, ["bodies"]));

const AllHandParts: ReadonlySet<PeoplePart> = new Set(HandParts);
const isOfHands = (part: PeoplePart): boolean => AllHandParts.has(part);

/** Whether any of these is found only once hands are looked for. */
export const hasHands = (parts: readonly PeoplePart[]): boolean =>
  parts.some(isOfHands);

/** Whether their hands have to be found as well, which takes another model. */
export const usesHands = (overlays: Graph): boolean =>
  overlaysOf(overlays).some(
    ({ mask }) => mask.kind === "people" && hasHands(mask.parts),
  );

/** The outlines of hands and nails among all others. */
export const handsOf = ({ outlines }: Pick<FoundPeople, "outlines">) =>
  outlines.filter(({ part }) => isOfHands(part));

/** The same people with these outlines for their hands. */
export const withHands = (
  people: FoundPeople,
  hands: FoundPeople["outlines"],
): FoundPeople => ({
  ...people,
  outlines: [
    ...people.outlines.filter(({ part }) => !isOfHands(part)),
    ...hands,
  ],
});

/**
 * What is known once something more was found. Bodies and hands are each looked
 * for by themselves, so what was known of the same people stays.
 */
export function withKnown(
  before: FoundPeople | null,
  found: FoundPeople | null,
): FoundPeople | null {
  if (!found || before?.people !== found.people) return found;
  const hands = handsOf(found);
  return {
    ...withHands(found, hands.length > 0 ? hands : handsOf(before)),
    bodies: found.bodies.length > 0 ? found.bodies : before.bodies,
  };
}
