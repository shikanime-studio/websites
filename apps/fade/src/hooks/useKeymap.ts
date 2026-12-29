import type { Command } from "../lib/settings";
import { useAtomValue } from "@effect/atom-react";
import { keyFor, keymapsAtom } from "../lib/settings";
import { useKeydown } from "./useKeydown";

const TextFields = "input:not([type=range]), textarea, [contenteditable]";

/** Keys typed into a field, or held with another, mean something else there. */
const isMeantElsewhere = ({
  target,
  ctrlKey,
  metaKey,
  altKey,
}: KeyboardEvent) =>
  ctrlKey ||
  metaKey ||
  altKey ||
  (target instanceof Element && target.closest(TextFields) !== null);

/** Which key triggers a command, and the DOM listener that fires it. */
export function useKeymap(command: Command, handler: () => void) {
  const keymaps = useAtomValue(keymapsAtom);
  const key = keyFor(keymaps, command);

  useKeydown((event) => {
    // An arrow that moved a slider must not also change photo.
    if (event.defaultPrevented || isMeantElsewhere(event)) return;
    if (event.key === key) {
      event.preventDefault();
      handler();
    }
  });
}
