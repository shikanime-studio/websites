import { AddedEffectSchema } from "@shikanime-studio/images/added-effect";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { ProblemKinds } from "./answer";

/** What the sealed worker can be asked, and what it answers with. */

/** Why there is no effect, as data, for people and for whatever writes code. */
export class EffectProblem extends Schema.TaggedError<EffectProblem>()(
  "EffectProblem",
  {
    kind: Schema.Literals(ProblemKinds),
    message: Schema.String,
    line: Schema.optionalKey(Schema.Int),
    column: Schema.optionalKey(Schema.Int),
  },
) {}

export class SealedRpcs extends RpcGroup.make(
  /** The effect that this TypeScript is. Its code is never run. */
  Rpc.make("compile", {
    payload: { source: Schema.String },
    success: AddedEffectSchema,
    error: EffectProblem,
  }),
) {}
