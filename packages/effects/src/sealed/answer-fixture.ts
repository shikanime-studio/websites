import type { Answer } from "./answer";
import { anyAddedEffect } from "@shikanime-studio/images/effect-fixture";
import * as fc from "fast-check";
import { ProblemKinds } from "./answer";

export const anyProblem = fc.record(
  {
    kind: fc.constantFrom(...ProblemKinds),
    message: fc.string(),
    line: fc.nat(),
    column: fc.nat(),
  },
  { requiredKeys: ["kind", "message"] },
);

/** What compiling can come to, right or wrong. */
export const anyAnswer: fc.Arbitrary<Answer> = fc.oneof(
  anyAddedEffect.map(({ declaration, code }) => ({ declaration, code })),
  fc.record({ declaration: fc.anything(), code: fc.string() }),
  fc.record({ problem: anyProblem }),
  fc.record({ declaration: fc.anything(), problem: anyProblem }),
);
