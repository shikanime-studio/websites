import type { BooleanFlags } from "@shikanime-studio/flags";
import { CurrentUser, Visitor } from "@shikanime-studio/sdk/session";
import { Subjects } from "@shikanime-studio/sdk/subjects";
import {
  SortiesRpcs,
  SubjectAway,
} from "@shikanime-studio/sorties-sdk/contract";
import { Effect, Option } from "effect";
import {
  finishDelivery,
  listDeliveries,
  removeDelivery,
  startDelivery,
} from "../lib/delivery/delivery";
import { knownPeople } from "../lib/people/known-people";
import { findPeople, invitePerson } from "../lib/people/studio-people";
import {
  chooseDate,
  getPlan,
  leaveSortie,
  refreshPlan,
  setPlace,
  setWindow,
} from "../lib/planner/plan";
import { setGuests, setNotes } from "../lib/sortie/details";
import { joinByLink } from "../lib/sortie/joining";
import { createSortie } from "../lib/sortie/new-sortie";
import { getShared, listSorties } from "../lib/sortie/shown";

/**
 * Every flag this app reads, with the value used when Flagship cannot answer.
 * The Worker reaches them through the FLAGS binding declared in wrangler.jsonc.
 *
 * Resolution lives in @shikanime-studio/flags and is imported dynamically:
 * OpenFeature and the Flagship SDK pull Node built-ins and `cloudflare:workers`,
 * neither of which may appear in the client graph.
 */
const FLAGS = {
  placePin: { key: "place-pin", fallback: true },
} satisfies BooleanFlags;

/** The flags one page needs, resolved once on the server. */
async function implGetFlags() {
  const [{ resolveFlags }, { env }] = await Promise.all([
    import("@shikanime-studio/flags/server"),
    import("cloudflare:workers"),
  ]);
  return Effect.runPromise(resolveFlags({ binding: env.FLAGS, flags: FLAGS }));
}

export const handlersLayer = SortiesRpcs.toLayer({
  listSorties: () => Effect.flatMap(CurrentUser, ({ id }) => listSorties(id)),
  createSortie: (payload) =>
    Effect.flatMap(CurrentUser, ({ id }) => createSortie(id, payload)),
  getSharedSortie: ({ token }) => getShared(token),
  getSubject: ({ language, ...subject }) =>
    Effect.flatMap(Subjects, ({ card }) => card(subject, language)).pipe(
      Effect.map(Option.getOrNull),
      Effect.tapError(({ cause }) =>
        Effect.logWarning(`${subject.app} did not answer`, cause),
      ),
      Effect.mapError(() => new SubjectAway({ app: subject.app })),
    ),
  joinSharedSortie: ({ token }) =>
    Effect.flatMap(CurrentUser, (user) => joinByLink(user, token)),
  getPlan: ({ token }) =>
    Effect.flatMap(Visitor, (visitor) => getPlan(token, visitor?.id ?? null)),
  refreshPlan: ({ token, force }) =>
    Effect.flatMap(CurrentUser, ({ id }) => refreshPlan(token, id, force)),
  setWindow: (payload) =>
    Effect.flatMap(CurrentUser, ({ id }) => setWindow(id, payload)),
  setPlace: (payload) =>
    Effect.flatMap(CurrentUser, ({ id }) => setPlace(id, payload)),
  setNotes: (payload) =>
    Effect.flatMap(CurrentUser, ({ id }) => setNotes(id, payload)),
  setGuests: (payload) =>
    Effect.flatMap(CurrentUser, ({ id }) => setGuests(id, payload)),
  chooseDate: (payload) =>
    Effect.flatMap(CurrentUser, ({ id }) => chooseDate(id, payload)),
  leaveSortie: ({ token }) =>
    Effect.flatMap(CurrentUser, ({ id }) => leaveSortie(id, token)),
  listDeliveries: ({ token }) =>
    Effect.flatMap(CurrentUser, ({ id }) => listDeliveries(id, token)),
  startDelivery: ({ token, files }) =>
    Effect.gen(function* () {
      const user = yield* CurrentUser;
      const { id } = yield* startDelivery(user.id, token, files);
      return { id };
    }),
  finishDelivery: ({ id }) =>
    Effect.flatMap(CurrentUser, (user) => finishDelivery(user.id, id)),
  removeDelivery: ({ id }) =>
    Effect.flatMap(CurrentUser, (user) => removeDelivery(user.id, id)),
  listKnownPeople: () =>
    Effect.flatMap(CurrentUser, ({ id }) => knownPeople(id)),
  findPeople: ({ name }) =>
    Effect.flatMap(CurrentUser, ({ id }) => findPeople(id, name)),
  invitePerson: ({ person }) =>
    Effect.flatMap(CurrentUser, ({ id }) => invitePerson(id, person)),
  getFlags: () => Effect.promise(() => implGetFlags()),
});
