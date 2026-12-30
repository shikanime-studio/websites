import { framingOf } from "@shikanime-studio/images";
import { make } from "effect/reactivity/Atom";
import { overlaysAtom } from "../edits/edits-atoms";
import { usesPeople } from "../people/people";
import { drawnPeopleAtom } from "../people/people-atoms";
import { pluginsAtom } from "../plugins/plugin-atoms";
import { selectedDrawingAtom, selectedItemAtom } from "./gallery-atoms";

/** How the photo on screen is cut, turned and bent, to find places in it. */
export const shownFramingAtom = make((get) => {
  const photo = get(selectedDrawingAtom);
  const item = get(selectedItemAtom);
  if (!photo || !item) return null;
  const overlays = get(overlaysAtom);
  const people = usesPeople(overlays) ? get(drawnPeopleAtom(item)) : null;
  return framingOf(overlays, get(pluginsAtom), { ...photo, people });
});
