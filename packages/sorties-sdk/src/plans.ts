import type { Duration } from "effect";
import { AppAway, askApp } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { SubjectKey, Timezone } from "@shikanime-studio/sdk/subjects";
import { Token } from "@shikanime-studio/std";
import { Context, Effect, Layer, Schema } from "effect";
import { Rpc, RpcGroup, RpcMiddleware } from "effect/rpc";
import { SortieLineSchema } from "./about";
import { SubjectAway } from "./contract";
import { usualPlans } from "./usual";

/**
 * Planning a sortie from another app, in someone's name. It only takes a title,
 * as in Sorties itself: the days and the place come from what it is about, and
 * the rest is said on its page.
 */

export const LongestTitle = 120;

/** What a sortie is called. */
export const SortieTitle = Schema.Trim.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(LongestTitle),
);

const PlanToken = Schema.String.check(Schema.isPattern(/^[a-f0-9]{24}$/));

/** The end of the link of a sortie that is still to be planned. */
export const newPlanToken = (): string => Token.make(12);

export const NewPlanSchema = Schema.Struct({
  /** Made by who asks, so that asking twice plans one sortie. */
  token: PlanToken,
  title: SortieTitle,
  /** Where who asks is, for when what it is about doesn't say. */
  timezone: Timezone,
  /** A thing of the app that asks, such as a convention. */
  about: Schema.NullOr(SubjectKey),
});
export type NewPlan = typeof NewPlanSchema.Type;

/** The sortie, which is theirs. */
export const PlannedSchema = Schema.Struct({
  ...SortieLineSchema.fields,
  token: PlanToken,
});
export type Planned = typeof PlannedSchema.Type;

/** Which app asks, and for whom, by their ids in Accounts. */
export class PlansCaller extends Context.Service<
  PlansCaller,
  { readonly app: string; readonly subject: string; readonly token: string }
>()("@shikanime-studio/sorties-sdk/PlansCaller") {}

/** Refuses an app that nobody allowed to plan for them. */
export class PlansAccess extends RpcMiddleware.Service<
  PlansAccess,
  { provides: PlansCaller }
>()("@shikanime-studio/sorties-sdk/PlansAccess", { error: NotAuthorized }) {}

/** Where Sorties answers the call below. */
export const plansPath = "/rpc/plans";

export class PlansRpcs extends RpcGroup.make(
  Rpc.make("plan", {
    payload: NewPlanSchema,
    success: PlannedSchema,
    /** Accounts may not say who they are, and the other app what it is about. */
    error: Schema.Union([NotAuthorized, SubjectAway]),
  }),
).middleware(PlansAccess) {}

/** Plans sorties for someone who allowed the app to do it. */
export class Plans extends Context.Service<
  Plans,
  {
    /** `token` is what Accounts gave for it, which says who asks. */
    readonly plan: (asked: {
      readonly token: string;
      readonly sortie: NewPlan;
    }) => Effect.Effect<Planned, NotAuthorized | SubjectAway | AppAway>;
  }
>()("@shikanime-studio/sorties-sdk/Plans") {}

/** Asks Sorties, which is at `site`. */
export const layer = ({
  site,
  within = usualPlans,
}: {
  readonly site: string;
  readonly within?: Duration.Input;
}) =>
  Layer.succeed(Plans, {
    plan: Effect.fn("Plans.plan")(({ token, sortie }) =>
      askApp(
        PlansRpcs,
        { url: `${site}${plansPath}`, token, within },
        (sorties) => sorties.plan(sortie),
      ).pipe(
        Effect.catchTag("RpcClientError", (cause) =>
          Effect.fail(new AppAway({ cause })),
        ),
      ),
    ),
  });
