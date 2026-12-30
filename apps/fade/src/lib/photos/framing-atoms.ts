import { framingOf } from "@shikanime-studio/images";
import { make } from "effect/reactivity/Atom";
import { shownOverlaysAtom } from "../edits/edits-atoms";
import { readDrawnPeople } from "../people/people-atoms";
import { pluginsAtom } from "../plugins/plugin-atoms";
import { selectedDrawingAtom, selectedItemAtom } from "./gallery-atoms";

/** How the photo on screen is cut, turned and bent, to find places in it. */
export const shownFramingAtom = make((get) => {
  const photo = get(selectedDrawingAtom);
  const item = get(selectedItemAtom);
  if (!photo || !item) return null;
  const overlays = get(shownOverlaysAtom);
  const people = readDrawnPeople(get, item, overlays);
  return framingOf(overlays, get(pluginsAtom), { ...photo, people });
});
