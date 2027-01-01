import { SignedIn } from "@shikanime-studio/sdk/session";
import { SubjectAway } from "@shikanime-studio/sorties-sdk/contract";
import {
  NewPlanSchema,
  PlannedSchema,
} from "@shikanime-studio/sorties-sdk/plans";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { AccountsAway, NotAllowed } from "../access/contract";

/** Where the server of an app answers its own pages about planning a sortie. */
export const planningPath = "/rpc/plans";

/** Sorties gave no answer. Why is in the logs. */
export class SortiesSilent extends Schema.TaggedError<SortiesSilent>()(
  "SortiesSilent",
  {},
) {}

const Unanswered = [NotAllowed, AccountsAway] as const;

/**
 * Planning a sortie without leaving the app that someone is in. Its own server
 * asks Sorties, as it keeps the permission.
 */
export class PlanningRpcs extends RpcGroup.make(
  /** Whether the app may plan for them, before a form is shown. */
  Rpc.make("check", { error: Schema.Union(Unanswered) }),
  Rpc.make("plan", {
    payload: NewPlanSchema,
    success: PlannedSchema,
    error: Schema.Union([...Unanswered, SortiesSilent, SubjectAway]),
  }),
).middleware(SignedIn) {}
