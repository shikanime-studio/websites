import { AddedEffectSchema } from "@shikanime-studio/images/added-effect";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import {
  ActionDeclarationSchema,
  ActionRequestSchema,
  ChangesSchema,
} from "../added-action";
import { ProblemKinds } from "./answer";

/** What the sealed worker can be asked, and what it answers with. */

/** Why there is no plugin, as data, for people and for whatever writes code. */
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
  /** What the action that this TypeScript is says of itself. */
  Rpc.make("describe", {
    payload: { source: Schema.String },
    success: ActionDeclarationSchema,
    error: EffectProblem,
  }),
  /** What an action makes of the edits of some photos: one for each photo. */
  Rpc.make("act", {
    payload: { source: Schema.String, request: ActionRequestSchema },
    success: ChangesSchema,
    error: EffectProblem,
  }),
) {}
