import type { Shown } from "./folder";

/** What is about to be done with a file or folder, in a window. */
export interface Doing {
  readonly what: "discard" | "move" | "rename";
  readonly entry: Shown;
}
