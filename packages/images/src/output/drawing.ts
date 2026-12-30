import type { Stream } from "effect";
import type { Look, Pixels } from "../engine/passes/deliver";
import type { Size } from "../engine/passes/framing";
import type { DrawFailed, OutOfGpuMemory } from "../errors";

/** A photo with its edits, from which the numbers of a file can be read. */
export interface Drawing extends Size {
  /**
   * Its rows from the top, some at a time, at its own size or a smaller one.
   * They are only read from the GPU as they are taken.
   */
  readonly read: (
    look: Look,
    size?: Size,
  ) => Stream.Stream<Pixels, DrawFailed | OutOfGpuMemory>;
}
