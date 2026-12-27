import type { Contents } from "./vfs";
import { Stream } from "effect";

/**
 * Contents that broke off by themselves. A place that was writing them is not
 * to blame, so there is no use in another one.
 */
export class Cut<E> {
  readonly cause: E;

  constructor(cause: E) {
    this.cause = cause;
  }
}

/** Contents whose own failures can be told from those of who writes them. */
export const marked = <E>({ size, bytes }: Contents<E>): Contents<Cut<E>> => ({
  size,
  bytes: Stream.mapError(bytes, (cause) => new Cut(cause)),
});
