import type { BooleanFlags } from "@shikanime-studio/flags";
import type { StudioUser } from "@shikanime-studio/sdk/session";
import type { SortieStatus } from "../lib/sortie/sortie";
import { HandleSchema } from "@shikanime-studio/accounts-sdk/handle";
import { CurrentUser, Visitor } from "@shikanime-studio/sdk/session";
import { Subjects } from "@shikanime-studio/sdk/subjects";
import {
  SortiesRpcs,
  SubjectAway,
} from "@shikanime-studio/sorties-sdk/contract";
import { and, asc, desc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { Effect, Option, Schema } from "effect";
import { added, membersOf } from "../lib/database";
import { createD1Database } from "../lib/db";
import {
  finishDelivery,
  listDeliveries,
  removeDelivery,
  startDelivery,
} from "../lib/delivery/delivery";
import { listReleases, makeProject } from "../lib/delivery/project";
import { CharacterQuery, parseLinks, ShareToken } from "../lib/inputs";
import { handleOfUser, pageOwner } from "../lib/people/handles";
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
import { saveMyProfile } from "../lib/profile/save-profile";
import { setGuests, setNotes } from "../lib/sortie/details";
import { shownTo } from "../lib/sortie/find";
import {
  createInvite,
  joinByInvite,
  joinByLink,
  revokeInvite,
} from "../lib/sortie/joining";
import { asOf, statusAt } from "../lib/sortie/moment";
import { createSortie } from "../lib/sortie/new-sortie";
import { listCast, listCharacters } from "../lib/sortie/on-set";
import { changeStatus, getSortie, setShoot } from "../lib/sortie/one-sortie";
import { subjectsOf } from "../lib/subject/sortie-subjects";
import * as schema from "../schema";

async function implListSorties(user: StudioUser) {
  const db = createD1Database();
  const [seats, joined] = await Promise.all([
    db
      .select({ sortieId: schema.sortieCast.sortieId })
      .from(schema.sortieCast)
      .where(eq(schema.sortieCast.userId, user.id)),
    db
      .select({ sortieId: schema.sortieAttendees.sortieId })
      .from(schema.sortieAttendees)
      .where(eq(schema.sortieAttendees.userId, user.id)),
  ]);
  const ids = new Set([...seats, ...joined].map((row) => row.sortieId));
  const rows = await db
    .select()
    .from(schema.sorties)
    .where(
      or(
        eq(schema.sorties.ledBy, user.id),
        eq(schema.sorties.requestedBy, user.id),
        ...(ids.size > 0 ? [inArray(schema.sorties.id, [...ids])] : []),
      ),
    )
    .orderBy(desc(schema.sorties.updatedAt));
  return rows.map((sortie) => shownTo(user.id, sortie));
}

/**
 * Public recap: anyone holding the token sees the shoot, never the account.
 * The token is the capability; no session is involved.
 */
const isShareToken = Schema.is(ShareToken);
const queryIn = Schema.decodeUnknownOption(CharacterQuery);

async function implGetSharedSortie(tokenRaw: string) {
  // One that was cut off while copying belongs to nothing.
  if (!isShareToken(tokenRaw)) return null;
  const db = createD1Database();
  const rows = await db
    .select()
    .from(schema.sorties)
    .where(eq(schema.sorties.shareToken, tokenRaw))
    .limit(1);
  const sortie = rows[0];
  if (!sortie) {
    return null;
  }
  const photos = await db
    .select({
      id: schema.sortiePhotos.id,
      contentType: schema.sortiePhotos.contentType,
      size: schema.sortiePhotos.sizeBytes,
    })
    .from(schema.sortiePhotos)
    .where(eq(schema.sortiePhotos.sortieId, sortie.id))
    .orderBy(asc(added(schema.sortiePhotos)));
  const photographer = await db
    .select({ name: schema.users.name })
    .from(schema.users)
    .where(eq(schema.users.id, sortie.ledBy))
    .limit(1);
  const client = await db
    .select({ name: schema.users.name })
    .from(schema.users)
    .where(eq(schema.users.id, sortie.requestedBy))
    .limit(1);
  const members = await membersOf(db, sortie);
  return {
    id: sortie.id,
    kind: sortie.kind,
    title: sortie.title,
    description: sortie.description,
    status: statusAt(sortie, Date.now()),
    characterNames: sortie.characterNames,
    startsLocal: sortie.startsLocal,
    timezone: sortie.timezone,
    locationName: sortie.locationName,
    locationAddress: sortie.locationAddress,
    locationLat: sortie.locationLat,
    locationLng: sortie.locationLng,
    shareToken: sortie.shareToken,
    windowStartsOn: sortie.windowStartsOn,
    durationMinutes: sortie.durationMinutes,
    attendees: members
      .filter((member) => member.standing === "member")
      .map((member) => member.name),
    characters: await listCharacters(db, sortie.id),
    cast: (await listCast(db, sortie.id)).map(({ id, role, name }) => ({
      id,
      role,
      name,
    })),
    photographerName: photographer[0]?.name ?? "Shikanime Studio",
    clientName: client[0]?.name ?? "Client",
    photos,
  };
}

/** The page of someone, at their handle. */
async function implGetPublicProfile(handle: string, ownerId: string) {
  const db = createD1Database();
  const rows = await db
    .select({
      userId: schema.photographerProfiles.userId,
      headline: schema.photographerProfiles.headline,
      bio: schema.photographerProfiles.bio,
      location: schema.photographerProfiles.location,
      instagram: schema.photographerProfiles.instagramHandle,
      links: schema.photographerProfiles.links,
      requests: schema.photographerProfiles.requestPolicy,
      name: schema.users.name,
      image: schema.users.image,
    })
    .from(schema.photographerProfiles)
    .innerJoin(
      schema.users,
      eq(schema.users.id, schema.photographerProfiles.userId),
    )
    .where(eq(schema.photographerProfiles.userId, ownerId))
    .limit(1);
  const profile = rows[0];
  if (!profile) {
    return null;
  }
  const accepted = await db
    .select({
      id: schema.sorties.id,
      kind: schema.sorties.kind,
      title: schema.sorties.title,
      characterNames: schema.sorties.characterNames,
      startsLocal: schema.sorties.startsLocal,
      timezone: schema.sorties.timezone,
      durationMinutes: schema.sorties.durationMinutes,
      locationName: schema.sorties.locationName,
      status: schema.sorties.status,
      deliveryReadyAt: schema.sorties.deliveryReadyAt,
      photoCount: sql<number>`(
          select count(*) from ${schema.sortiePhotos}
          where ${schema.sortiePhotos.sortieId} = ${schema.sorties.id}
        )`.mapWith(Number),
    })
    .from(schema.sorties)
    .where(
      and(
        eq(schema.sorties.ledBy, profile.userId),
        eq(schema.sorties.kind, "shoot"),
        // A request is between two people until the photographer accepts it.
        ne(schema.sorties.status, "requested"),
      ),
    )
    .orderBy(desc(schema.sorties.startsLocal));
  // Which of them are over depends on the clocks of each.
  const now = Date.now();
  const shoots = accepted.map((shoot) => asOf(shoot, now));
  const isPast = ({ status }: { status: SortieStatus }) =>
    status === "completed" || status === "delivered";
  return {
    name: profile.name,
    image: profile.image,
    handle,
    headline: profile.headline,
    bio: profile.bio,
    location: profile.location,
    instagram: profile.instagram,
    links: parseLinks(profile.links),
    acceptRequests: profile.requests === "open",
    plans: shoots.filter((shoot) => !isPast(shoot)).slice(0, 8),
    past: shoots.filter(isPast).slice(0, 12),
  };
}

async function implGetMyProfile(user: StudioUser, handle: string | null) {
  const db = createD1Database();
  const rows = await db
    .select()
    .from(schema.photographerProfiles)
    .where(eq(schema.photographerProfiles.userId, user.id))
    .limit(1);
  // Who never saved one starts from an empty one.
  const profile = rows[0];
  return {
    handle,
    headline: profile?.headline ?? "",
    bio: profile?.bio ?? "",
    location: profile?.location ?? "",
    instagram: profile?.instagramHandle ?? "",
    acceptRequests: profile?.requestPolicy !== "closed",
    links: parseLinks(profile?.links),
    name: user.name,
  };
}

/** Character search for the picker: name, series, or both. */
async function implSearchCharacters(qRaw: string) {
  const q = Option.getOrElse(queryIn(qRaw), () => "");
  if (q.length < 2) {
    return [];
  }
  const db = createD1Database();
  const like = `%${q.toLowerCase()}%`;
  return db
    .select({
      id: schema.characters.id,
      name: schema.characters.name,
      series: schema.series.name,
    })
    .from(schema.characters)
    .leftJoin(schema.series, eq(schema.series.id, schema.characters.seriesId))
    .where(
      or(
        sql`lower(${schema.characters.name}) like ${like}`,
        sql`lower(${schema.series.name}) like ${like}`,
      ),
    )
    .orderBy(asc(schema.characters.name))
    .limit(8);
}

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

/** What only fails when something is wrong with us. */
const call = <A>(fn: () => Promise<A>) => Effect.promise(fn);

/** `call`, for what is asked behind `SignedIn`. */
const asUser = <A>(fn: (user: StudioUser) => Promise<A>) =>
  Effect.flatMap(CurrentUser, (user) => call(() => fn(user)));

const readHandle = Schema.decodeUnknownOption(HandleSchema);

/** The page at a handle that someone typed or followed, if there is one. */
const pageAt = Effect.fnUntraced(function* (typed: string) {
  const handle = Option.getOrNull(readHandle(typed));
  if (handle === null) return null;
  const ownerId = yield* pageOwner(handle);
  return ownerId === null
    ? null
    : yield* call(() => implGetPublicProfile(handle, ownerId));
});

export const handlersLayer = SortiesRpcs.toLayer({
  listSorties: () => asUser(implListSorties),
  getSortie: ({ id }) =>
    Effect.flatMap(CurrentUser, (user) => getSortie(user.id, id)),
  createSortie: (payload) =>
    Effect.flatMap(CurrentUser, (user) => createSortie(user, payload)),
  setShoot: (payload) =>
    Effect.flatMap(CurrentUser, ({ id }) => setShoot(id, payload)),
  getSharedSortie: Effect.fnUntraced(function* ({ token }) {
    const sortie = yield* call(() => implGetSharedSortie(token));
    return sortie === null
      ? null
      : { ...sortie, subjects: yield* subjectsOf(sortie.id) };
  }),
  getSubject: ({ language, ...subject }) =>
    Effect.flatMap(Subjects, ({ card }) => card(subject, language)).pipe(
      Effect.map(Option.getOrNull),
      Effect.tapError(({ cause }) =>
        Effect.logWarning(`${subject.app} did not answer`, cause),
      ),
      Effect.mapError(() => new SubjectAway({ app: subject.app })),
    ),
  getPublicProfile: ({ handle }) => pageAt(handle),
  saveMyProfile: (payload) =>
    Effect.flatMap(CurrentUser, ({ id }) => saveMyProfile(id, payload)),
  getMyProfile: () =>
    Effect.gen(function* () {
      const user = yield* CurrentUser;
      const handle = yield* handleOfUser(user.id);
      return yield* call(() => implGetMyProfile(user, handle));
    }),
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
    Effect.flatMap(CurrentUser, ({ id }) => startDelivery(id, token, files)),
  finishDelivery: ({ id }) =>
    Effect.flatMap(CurrentUser, (user) => finishDelivery(user.id, id)),
  removeDelivery: ({ id }) =>
    Effect.flatMap(CurrentUser, (user) => removeDelivery(user.id, id)),
  makeProject: ({ delivery }) =>
    Effect.flatMap(CurrentUser, ({ id }) => makeProject(id, delivery)),
  listReleases: ({ token }) =>
    Effect.flatMap(CurrentUser, ({ id }) => listReleases(id, token)),
  listKnownPeople: () =>
    Effect.flatMap(CurrentUser, ({ id }) => knownPeople(id)),
  findPeople: ({ name }) =>
    Effect.flatMap(CurrentUser, ({ id }) => findPeople(id, name)),
  invitePerson: ({ person }) =>
    Effect.flatMap(CurrentUser, ({ id }) => invitePerson(id, person)),
  searchCharacters: ({ query }) => call(() => implSearchCharacters(query)),
  createInvite: (payload) =>
    Effect.flatMap(CurrentUser, ({ id }) => createInvite(id, payload)),
  revokeInvite: (payload) =>
    Effect.flatMap(CurrentUser, ({ id }) => revokeInvite(id, payload)),
  joinByInvite: (payload) =>
    Effect.flatMap(CurrentUser, (user) => joinByInvite(user, payload)),
  changeSortieStatus: (payload) =>
    Effect.flatMap(CurrentUser, ({ id }) => changeStatus(id, payload)),
  getFlags: () => call(() => implGetFlags()),
});
