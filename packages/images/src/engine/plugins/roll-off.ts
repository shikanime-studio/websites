import { d, std } from "typegpu";

/** Where brightness is held, and how gently it gets there. */
export const RollOff = d.struct({
  /** No value is above it: from 0.5 to 1. */
  limit: d.f32,
  /** At 0 all above the limit is cut off. At 1 it bends from the middle on. */
  soft: d.f32,
});

/**
 * Holds a value under a limit. What is cut off is all the same after it, so
 * with some softness the values before it are pressed closer together instead.
 */
export const rollOff = (value: number, limit: number, soft: number): number => {
  "use gpu";
  const room = std.max(soft * (limit - 0.5), 0.0001);
  const from = limit - room;
  // It starts as steep as the line that it leaves, and is level at 2.
  const t = std.clamp((value - from) / room, 0, 2);
  return std.min(value, from + room * (t - (t * t) / 4));
};
