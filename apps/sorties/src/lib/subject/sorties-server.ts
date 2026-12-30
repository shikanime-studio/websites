import type { Caller } from "@shikanime-studio/sdk/caller";
import type { Subject } from "@shikanime-studio/sdk/subjects";
import type { SortieLine } from "@shikanime-studio/sorties-sdk/about";
import type { Db } from "../database";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { SubjectAppSchema } from "@shikanime-studio/sdk/subjects";
import {
  AboutAccess,
  AboutCaller,
  AboutRpcs,
  MostSorties,
} from "@shikanime-studio/sorties-sdk/about";
import { and, desc, eq, exists, or } from "drizzle-orm";
import { Context, Effect, Layer, Schema } from "effect";
import * as schema from "../../schema";
import { membersOf } from "../database";

export interface SortiesServerOptions {
  readonly db: Db;
  /** Which app asks and for whom, if it may see their sorties. */
  readonly callerOf: (headers: Headers) => Promise<Caller | null>;
}

class SortiesServer extends Context.Service<
  SortiesServer,
  SortiesServerOptions
>()("@shikanime-studio/sorties/SortiesServer") {}

/** Who a person of Accounts is here, or nobody if they never came. */
async function userOf(db: Db, person: string): Promise<string | null> {
  const [account] = await db
    .select({ userId: schema.accounts.userId })
    .from(schema.accounts)
    .where(
      and(
        eq(schema.accounts.providerId, "accounts"),
        eq(schema.accounts.accountId, person),
      ),
    )
    .limit(1);
  return account?.userId ?? null;
}

/** The sorties about this that someone is on, as `membersOf` has it. */
export async function sortiesAbout(
  db: Db,
  userId: string,
  { app, key }: Subject,
): Promise<SortieLine[]> {
  const { sorties, sortieAttendees, sortieCast, sortieSubjects } = schema;
  const rows = await db
    .select({ sortie: sorties })
    .from(sortieSubjects)
    .innerJoin(sorties, eq(sorties.id, sortieSubjects.sortieId))
    .where(
      and(
        eq(sortieSubjects.app, app),
        eq(sortieSubjects.key, key),
        or(
          eq(sorties.ledBy, userId),
          eq(sorties.requestedBy, userId),
          exists(
            db
              .select()
              .from(sortieAttendees)
              .where(
                and(
                  eq(sortieAttendees.sortieId, sorties.id),
                  eq(sortieAttendees.userId, userId),
                ),
              ),
          ),
          exists(
            db
              .select()
              .from(sortieCast)
              .where(
                and(
                  eq(sortieCast.sortieId, sorties.id),
                  eq(sortieCast.userId, userId),
                ),
              ),
          ),
        ),
      ),
    )
    // Without a date they come last, as SQLite has nothing before anything.
    .orderBy(desc(sorties.startsLocal), desc(sorties.updatedAt))
    .limit(MostSorties);
  return Promise.all(
    rows.map(async ({ sortie }) => ({
      title: sortie.title,
      path: `/sorties/${sortie.id}`,
      startsLocal: sortie.startsLocal,
      place: sortie.locationName,
      peopleCount: (await membersOf(db, sortie)).length,
    })),
  );
}

const Access = Layer.effect(
  AboutAccess,
  Effect.map(
    SortiesServer,
    ({ callerOf }) =>
      (answer, { headers }) =>
        Effect.gen(function* () {
          const caller = yield* Effect.promise(() =>
            callerOf(new Headers(headers)),
          );
          if (!caller) return yield* new NotAuthorized();
          return yield* Effect.provideService(answer, AboutCaller, {
            app: caller.app,
            person: caller.subject,
          });
        }),
  ),
);

const isSubjectApp = Schema.is(SubjectAppSchema);

const Handlers = AboutRpcs.toLayer({
  about: ({ key }) =>
    Effect.gen(function* () {
      const { db } = yield* SortiesServer;
      const { app, person } = yield* AboutCaller;
      // An app hears of its own things only.
      if (!isSubjectApp(app)) return [];
      return yield* Effect.promise(async () => {
        const userId = await userOf(db, person);
        return userId === null ? [] : sortiesAbout(db, userId, { app, key });
      });
    }),
});

/** One call of another app of the studio, in someone's name. */
export const answerSorties = (
  request: Request,
  options: SortiesServerOptions,
): Promise<Response> =>
  answerRpc(
    AboutRpcs,
    Layer.merge(Handlers, Access).pipe(
      Layer.provideMerge(Layer.succeed(SortiesServer, options)),
    ),
    request,
  );
