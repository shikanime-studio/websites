/**
 * What comes out of the sealed worker. Types only: whoever wrote the effect can
 * send anything from there, so the page checks each answer.
 */

export const ProblemKinds = [
  /** It is not TypeScript. */
  "syntax",
  /** It imports something else than "fade". */
  "import",
  /** Its code stopped with an error before there was an effect. */
  "failed",
  /** It is not an effect, or says something wrong about itself. */
  "shape",
  /** Its pixel function can't become a shader. */
  "shader",
  /** It takes too long. */
  "slow",
  /** What makes shaders could not be loaded. */
  "unavailable",
] as const;
export type ProblemKind = (typeof ProblemKinds)[number];

export interface Problem {
  readonly kind: ProblemKind;
  readonly message: string;
  /** From 1, in the text of the effect. */
  readonly line?: number;
  readonly column?: number;
}

export type Answer =
  /** What the effect says of itself, and its shader. */
  | { readonly declaration: unknown; readonly code: string }
  | { readonly declaration?: unknown; readonly problem: Problem };
