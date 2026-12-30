import type { KeyboardEvent } from "react";
import type { PointedPreset } from "../../lib/edits/edits-atoms";
import { RegistryContext } from "@effect/atom-react";
import { use } from "react";
import { pointedPresetAtom } from "../../lib/edits/edits-atoms";

/** What moves a slider or a point, or presses a button. */
const Moves = /^(?:Arrow.+|Home|End|Page.+|Enter| |Delete|Backspace)$/;

const isTyped = (target: EventTarget): boolean =>
  target instanceof HTMLInputElement && target.type !== "range";

/**
 * While a mouse rests on a preset, the sliders are not where the photo has them.
 * A key would go on from there, and make the preset part of the step. So the
 * first one only brings them back. What is `unmoved` leaves them as they are.
 */
export function useOwnKeys(unmoved?: PointedPreset) {
  const registry = use(RegistryContext);
  return {
    onKeyDownCapture: (event: KeyboardEvent) => {
      const pointed = registry.get(pointedPresetAtom);
      if (pointed === null || pointed === unmoved) return;
      if (!Moves.test(event.key) || isTyped(event.target)) return;
      registry.set(pointedPresetAtom, null);
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
