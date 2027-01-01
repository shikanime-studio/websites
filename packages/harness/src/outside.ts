import type { Effect, Scope } from "effect";
import type { ModelFailed } from "./model";

/**
 * An assistant that thinks for itself, such as Codex or Claude, in place of the
 * harness. It says what ACP has for it, and the tools stay where they are.
 */
export interface Outside {
  /** Starts it, until the scope closes. */
  readonly start: Effect.Effect<
    {
      readonly readable: ReadableStream<unknown>;
      readonly writable: WritableStream<object>;
    },
    ModelFailed,
    Scope.Scope
  >;
}
