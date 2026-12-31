import type { BooleanFlags } from "@shikanime-studio/flags";
import { CurrentUser, Visitor } from "@shikanime-studio/sdk/session";
import { Subjects } from "@shikanime-studio/sdk/subjects";
import {
  SortiesRpcs,
  SubjectAway,
} from "@shikanime-studio/sorties-sdk/contract";
import { Effect, Option } from "effect";
import { PAGE_POLICY } from "../lib/config";
import { decided } from "../lib/decided";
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
import { calendarPolicy, peoplePolicy } from "../lib/policy";
import { setGuests } from "../lib/sortie/details";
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
  const [{ resolveFlags }, { flagshipProvider }, { env }] = await Promise.all([
    import("@shikanime-studio/flags/server"),
    import("@shikanime-studio/flags/cloudflare"),
    import("cloudflare:workers"),
  ]);
  return Effect.runPromise(
    resolveFlags({ provider: flagshipProvider(env.FLAGS), flags: FLAGS }),
  );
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
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      const { freshFor, readTogether } = yield* decided(calendarPolicy);
      const asked = { token, force, freshFor, readTogether };
      return yield* refreshPlan(id, asked);
    }),
  setWindow: (payload) =>
    Effect.flatMap(CurrentUser, ({ id }) => setWindow(id, payload)),
  setPlace: (payload) =>
    Effect.flatMap(CurrentUser, ({ id }) => setPlace(id, payload)),
  setGuests: (payload) =>
    Effect.flatMap(CurrentUser, ({ id }) => setGuests(id, payload)),
  chooseDate: (payload) =>
    Effect.flatMap(CurrentUser, ({ id }) =>
      chooseDate(id, { ...payload, ...PAGE_POLICY }),
    ),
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
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      return yield* knownPeople(id, yield* decided(peoplePolicy));
    }),
  findPeople: ({ name }) =>
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      const policy = yield* decided(peoplePolicy);
      return yield* findPeople(id, { name, ...policy });
    }),
  invitePerson: ({ person }) =>
    Effect.flatMap(CurrentUser, ({ id }) => invitePerson(id, person)),
  getFlags: () => Effect.promise(() => implGetFlags()),
});
