import type { Duration as Durations } from "effect";
import { Duration, Effect } from "effect";
import { usualReadWithin } from "./usual";

export interface Options {
  /** When the file is let go: after `usualReadWithin` unless it is said. */
  readonly readWithin?: Durations.Input;
}

/** Saves a file that this page has, where the browser keeps downloads. */
export const save = (
  file: Blob,
  name: string,
  { readWithin = usualReadWithin }: Options = {},
): Effect.Effect<void> =>
  Effect.sync(() => {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), Duration.toMillis(readWithin));
  });
