import type { ProfileType } from "@shikanime-studio/foundation/auth/person";
import type { Caller, FindCaller } from "@shikanime-studio/sdk/caller";
import type { NewPlan } from "@shikanime-studio/sorties-sdk/plans";
import type { PagePolicy } from "../policy";
import { personOf } from "@shikanime-studio/foundation/auth/person";
import { Database } from "@shikanime-studio/platform";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { SubjectAppSchema, Subjects } from "@shikanime-studio/sdk/subjects";
import { SubjectAway } from "@shikanime-studio/sorties-sdk/contract";
import {
  PlansAccess,
  PlansCaller,
  PlansRpcs,
} from "@shikanime-studio/sorties-sdk/plans";
import { Clock, Effect, Layer, Option, Schema } from "effect";
import { firstWindow } from "../planner/planner";
import { wallTime } from "../planner/zone";
import { draftFor } from "../subject/subject";
import { createSortie } from "./new-sortie";
import { readDraft } from "./request";

type Policy = Pick<PagePolicy, "usualDays" | "usualLength" | "visitLength">;

export interface PlansServerOptions {
  /** Which app asks and for whom, if it may plan for them. */
  readonly callerOf: FindCaller;
  /** What Accounts says of that person. */
  readonly profileOf: (caller: Caller) => Promise<ProfileType | null>;
  readonly services: Layer.Layer<Database.Database | Subjects>;
  readonly policy: Policy;
}

const isSubjectApp = Schema.is(SubjectAppSchema);

/** Any language does: only the days and the place are taken from it. */
const CardLanguage = "en";

/** What the app that asks says of it. An app names its own things only. */
const cardOf = Effect.fnUntraced(function* (app: string, key: string | null) {
  if (key === null || !isSubjectApp(app)) return null;
  const subject = { app, key };
  const { card } = yield* Subjects;
  const found = yield* Effect.catch(card(subject, CardLanguage), (cause) =>
    Effect.andThen(
      Effect.logWarning(`${app} did not answer`, cause),
      new SubjectAway({ app }),
    ),
  );
  return Option.isNone(found)
    ? yield* new SubjectAway({ app })
    : { subject, card: found.value };
});

const nothingYet = { days: null, place: null, about: null };

/** What the start page of Sorties would have asked for. */
const askedFor = Effect.fnUntraced(function* (
  { title, timezone, token, about }: NewPlan,
  app: string,
  policy: Policy,
) {
  const now = yield* Clock.currentTimeMillis;
  const known = yield* cardOf(app, about);
  const today = (zone: string) => wallTime(now, zone).slice(0, 10);
  const from = known
    ? draftFor(
        known.subject,
        known.card,
        today(known.card.timezone ?? timezone),
        policy,
      )
    : {};
  const draft = { ...nothingYet, ...from, title };
  const first = firstWindow(timezone, { ...policy, now });
  const asked = yield* Effect.fromResult(readDraft(draft, first, timezone));
  return { ...asked, shareToken: token };
});

const handlersOf = ({ profileOf, policy }: PlansServerOptions) =>
  PlansRpcs.toLayer({
    plan: (sortie) =>
      Effect.gen(function* () {
        const db = yield* Database.Database;
        const caller = yield* PlansCaller;
        const userId = yield* Effect.promise(() =>
          personOf(db, caller.subject, () => profileOf(caller)),
        );
        if (userId === null) return yield* new NotAuthorized();
        const asked = yield* askedFor(sortie, caller.app, policy);
        const made = yield* createSortie(userId, asked);
        return {
          title: made.title,
          path: `/s/${made.shareToken}`,
          token: made.shareToken,
          startsLocal: made.startsLocal,
          place: made.locationName,
          peopleCount: 1,
        };
        // The contract takes nothing that the form would not.
      }).pipe(
        Effect.catchTags({
          DraftFaulty: (error) => Effect.die(error),
          Unfit: (error) => Effect.die(error),
        }),
      ),
  });

const accessOf = ({ callerOf }: PlansServerOptions) =>
  Layer.succeed(PlansAccess, (answer, { headers }) =>
    Effect.gen(function* () {
      const caller = yield* Effect.orDie(callerOf(new Headers(headers)));
      if (!caller) return yield* new NotAuthorized();
      return yield* Effect.provideService(answer, PlansCaller, caller);
    }),
  );

/** One call of another app that plans a sortie, in someone's name. */
export const answerPlans = (
  request: Request,
  options: PlansServerOptions,
): Promise<Response> =>
  answerRpc(
    PlansRpcs,
    Layer.merge(handlersOf(options), accessOf(options)).pipe(
      Layer.provideMerge(options.services),
    ),
    request,
  );
