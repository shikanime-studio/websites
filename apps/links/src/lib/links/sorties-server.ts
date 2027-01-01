import type { ProfileType } from "@shikanime-studio/foundation/auth/person";
import type { Caller, FindCaller } from "@shikanime-studio/sdk/caller";
import type { Invitations } from "@shikanime-studio/sorties-sdk/invitation";
import type { PagePolicy } from "../policy";
import { personOf } from "@shikanime-studio/foundation/auth/person";
import {
  SortieLinksAccess,
  SortieLinksCaller,
  SortieLinksRpcs,
} from "@shikanime-studio/links-sdk/sorties";
import { Database } from "@shikanime-studio/platform";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { invitationPath } from "@shikanime-studio/sorties-sdk/invitation";
import { and, eq } from "drizzle-orm";
import { Clock, Effect, Layer } from "effect";
import { pageLinks } from "../../schema";
import { addLink } from "./links";

export interface SortiesServerOptions {
  /** Which app asks and for whom, if it may change their page. */
  readonly callerOf: FindCaller;
  /** What Accounts says of that person. */
  readonly profileOf: (caller: Caller) => Promise<ProfileType | null>;
  readonly services: Layer.Layer<Database.Database | Invitations>;
  readonly policy: Pick<PagePolicy, "mostLinks">;
  /** Where Sorties is. */
  readonly site: string;
}

/** Who is asked for, by their id here. */
const askedFor = Effect.fnUntraced(function* ({
  profileOf,
}: SortiesServerOptions) {
  const db = yield* Database.Database;
  const caller = yield* SortieLinksCaller;
  const userId = yield* Effect.promise(() =>
    personOf(db, caller.subject, () => profileOf(caller)),
  );
  return userId ?? (yield* new NotAuthorized());
});

const isShown = (userId: string, targetUrl: string) =>
  Effect.map(
    Database.query((db) =>
      db
        .select({ id: pageLinks.id })
        .from(pageLinks)
        .where(
          and(eq(pageLinks.userId, userId), eq(pageLinks.targetUrl, targetUrl)),
        ),
    ),
    (found) => found.length > 0,
  );

const handlersOf = (options: SortiesServerOptions) => {
  const { policy, site } = options;
  const linkTo = (sortie: string) => `${site}${invitationPath(sortie)}`;
  return SortieLinksRpcs.toLayer({
    isShown: ({ sortie }) =>
      Effect.flatMap(askedFor(options), (id) => isShown(id, linkTo(sortie))),
    show: ({ sortie }) =>
      Effect.gen(function* () {
        const userId = yield* askedFor(options);
        const now = new Date(yield* Clock.currentTimeMillis);
        const written = { url: linkTo(sortie), name: "" };
        if (yield* isShown(userId, written.url)) return;
        yield* addLink(userId, written, { ...policy, now, site }).pipe(
          // They pressed twice: it is what they wanted.
          Effect.catchTag("AlreadyThere", () => Effect.void),
        );
      }),
  });
};

const accessOf = ({ callerOf }: SortiesServerOptions) =>
  Layer.succeed(SortieLinksAccess, (answer, { headers }) =>
    Effect.gen(function* () {
      const caller = yield* Effect.orDie(callerOf(new Headers(headers)));
      if (!caller) return yield* new NotAuthorized();
      return yield* Effect.provideService(answer, SortieLinksCaller, caller);
    }),
  );

/** One call of another app about the sorties on someone's page. */
export const answerSortieLinks = (
  request: Request,
  options: SortiesServerOptions,
): Promise<Response> =>
  answerRpc(
    SortieLinksRpcs,
    Layer.merge(handlersOf(options), accessOf(options)).pipe(
      Layer.provideMerge(options.services),
    ),
    request,
  );
