import type * as t from "@babel/types";
import type { Problem, ProblemKind } from "./answer";

/** Ends the work on an effect. The code of the effect can't catch it. */
export class Refused extends Error {
  readonly problem: Problem;

  constructor(problem: Problem) {
    super(problem.message);
    this.problem = problem;
  }
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

export const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** Whoever passes an error on puts it in one of their own. */
export function firstCause(error: unknown): unknown {
  let cause = error;
  while (
    !(cause instanceof Refused) &&
    cause instanceof Error &&
    cause.cause !== undefined
  ) {
    cause = cause.cause;
  }
  return cause;
}

/** Runs one step, whose errors are of this kind unless they say another. */
export function attempt<A>(
  kind: ProblemKind,
  run: () => A,
  problemOf: (error: unknown) => Omit<Problem, "kind"> = (error) => ({
    message: messageOf(error),
  }),
): A {
  try {
    return run();
  } catch (error) {
    const cause = firstCause(error);
    if (cause instanceof Refused) throw cause;
    throw new Refused({ kind, ...problemOf(cause) });
  }
}

/** With the place of this piece of the code. */
export function refuse(
  node: t.Node,
  message: string,
  kind: ProblemKind = "failed",
): Refused {
  const { loc } = node;
  if (!loc) return new Refused({ kind, message });
  const { line, column } = loc.start;
  return new Refused({ kind, message, line, column: column + 1 });
}

const Words = /(?=[A-Z])/;
export const unsupported = (node: t.Node) =>
  refuse(
    node,
    `An effect can't use this: ${node.type.split(Words).join(" ").toLowerCase()}`,
  );
