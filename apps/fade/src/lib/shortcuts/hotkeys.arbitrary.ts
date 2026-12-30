import type { HotkeyChord } from "@tanstack/react-hotkeys";
import * as fc from "fast-check";

const letters = fc.constantFrom("A", "J", "K", "Z", "1", "Home", "ArrowLeft");
const modifiers = fc.constantFrom("Mod", "Alt", "Mod+Shift", "Mod+Alt");

/** Keys that a shortcut can have. Few, so that they often meet. */
export const hotkeys: fc.Arbitrary<HotkeyChord> = fc.oneof(
  letters,
  fc.constantFrom("+", "-", "?"),
  fc
    .tuple(modifiers, letters)
    .map(([held, key]): HotkeyChord => `${held}+${key}`),
);
