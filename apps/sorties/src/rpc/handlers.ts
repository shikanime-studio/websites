import type { StudioUser } from "@shikanime-studio/app/auth/session";
import type { BooleanFlags } from "@shikanime-studio/flags";
import type { CastEntry, CharacterEntry } from "../lib/cast";
import type { CreateSortieInputType } from "./contract";
import { CurrentUser, Visitor } from "@shikanime-studio/app/auth/session";
import { and, asc, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { Effect } from "effect";
import {
  castOf,
  charactersLine,
  createInviteToken,
  isInviteUsable,
  normalizeCast,
  normalizeCharacters,
} from "../lib/cast";
import { Conventions } from "../lib/convention/convention";
import { membersOf, standingOf } from "../lib/database";
import { createD1Database } from "../lib/db";
import {
  finishDelivery,
  listDeliveries,
  removeDelivery,
  startDelivery,
} from "../lib/delivery/delivery";
import {
  dropFolder,
  followPeople,
  getFolder,
  makeFolder,
  tellOfFiles,
} from "../lib/delivery/folder";
import {
  CharacterQuery,
  HandleText,
  Id,
  NewInvite,
  NewSortie,
  NewStatus,
  parseLinks,
  Profile,
  read,
  readId,
  RevokedInvite,
  ShareToken,
  Shoot,
  UsedInvite,
} from "../lib/inputs";
import { knownPeople } from "../lib/people/known-people";
import {
  chooseDate,
  getPlan,
  leaveSortie,
  refreshPlan,
  setPlace,
  setWindow,
} from "../lib/planner/plan";
import { createShareToken, serializeInvitees } from "../lib/sortie/sharing";
import { canTransition } from "../lib/sortie/sortie";
import * as schema from "../schema";
import { ApiError, group } from "./contract";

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
  return db
    .select()
    .from(schema.sorties)
    .where(
      or(
        eq(schema.sorties.photographerId, user.id),
        eq(schema.sorties.clientId, user.id),
        ...(ids.size > 0 ? [inArray(schema.sorties.id, [...ids])] : []),
      ),
    )
    .orderBy(desc(schema.sorties.updatedAt));
}

async function implGetSortie(user: StudioUser, idRaw: string) {
  const id = readId(idRaw);
  const db = createD1Database();
  const rows = await db
    .select()
    .from(schema.sorties)
    .where(eq(schema.sorties.id, id))
    .limit(1);
  const sortie = rows[0];
  if (!sortie) {
    throw new Error("Not found");
  }
  const standing = await standingOf(db, sortie, user.id);
  if (!standing) {
    throw new Error("Not found");
  }
  const isOwner = standing === "owner";
  const photos = await db
    .select({
      id: schema.sortiePhotos.id,
      contentType: schema.sortiePhotos.contentType,
      size: schema.sortiePhotos.size,
      createdAt: schema.sortiePhotos.createdAt,
    })
    .from(schema.sortiePhotos)
    .where(eq(schema.sortiePhotos.sortieId, id))
    .orderBy(asc(schema.sortiePhotos.id));
  const attendees = await db
    .select({
      id: schema.sortieAttendees.id,
      name: schema.users.name,
    })
    .from(schema.sortieAttendees)
    .innerJoin(schema.users, eq(schema.users.id, schema.sortieAttendees.userId))
    .where(eq(schema.sortieAttendees.sortieId, id))
    .orderBy(asc(schema.sortieAttendees.id));
  const characters = await listCharacters(db, id);
  const cast = await listCast(db, id);
  // Invite tokens are capabilities: crew can read the shoot, not hand out
  // more seats. Only the two owners see the links.
  const invites = isOwner
    ? await db
        .select()
        .from(schema.sortieInvites)
        .where(eq(schema.sortieInvites.sortieId, id))
        .orderBy(desc(schema.sortieInvites.id))
    : [];
  return {
    ...sortie,
    // Addresses are for whoever sends the invitations.
    invitees: isOwner ? sortie.invitees : "[]",
    isOwner,
    isPhotographer: sortie.photographerId === user.id,
    photos,
    attendees,
    characters,
    cast,
    invites,
  };
}

type Database = ReturnType<typeof createD1Database>;

/** The series of this name, which is new when nobody has named it before. */
async function seriesNamed(
  db: Database,
  name: string,
  now: Date,
): Promise<number | null> {
  const find = db
    .select({ id: schema.series.id })
    .from(schema.series)
    .where(eq(schema.series.name, name))
    .limit(1);
  const add = db
    .insert(schema.series)
    .values({ name, createdAt: now })
    .onConflictDoNothing()
    .returning({ id: schema.series.id });
  return findOrAdd(find, add);
}

async function characterNamed(
  db: Database,
  name: string,
  seriesId: number | null,
  now: Date,
): Promise<number | null> {
  const { characters } = schema;
  const isInSeries =
    seriesId === null
      ? isNull(characters.seriesId)
      : eq(characters.seriesId, seriesId);
  const find = db
    .select({ id: characters.id })
    .from(characters)
    .where(and(eq(characters.name, name), isInSeries))
    .limit(1);
  const add = db
    .insert(characters)
    .values({ name, seriesId, createdAt: now })
    .onConflictDoNothing()
    .returning({ id: characters.id });
  return findOrAdd(find, add);
}

type Ids = PromiseLike<ReadonlyArray<{ id: number }>>;

/** Queries run when they are awaited, and may run again. */
async function findOrAdd(find: Ids, add: Ids): Promise<number | null> {
  // Adds nothing when someone else was faster: then it is there to be found.
  const row = (await find)[0] ?? (await add)[0] ?? (await find)[0];
  return row?.id ?? null;
}

/** The characters a shoot is photographing, added when they are new. */
async function resolveCharacters(
  db: Database,
  entries: readonly CharacterEntry[],
): Promise<number[]> {
  const ids: number[] = [];
  const now = new Date();
  for (const { name, series } of normalizeCharacters(entries)) {
    const seriesId = series ? await seriesNamed(db, series, now) : null;
    const id = await characterNamed(db, name, seriesId, now);
    if (id !== null) ids.push(id);
  }
  return ids;
}

async function insertCast(
  db: ReturnType<typeof createD1Database>,
  sortieId: number,
  entries: readonly CastEntry[],
  now: Date,
): Promise<void> {
  const rows = normalizeCast(entries);
  if (rows.length === 0) return;
  await db.insert(schema.sortieCast).values(
    rows.map((entry) => ({
      sortieId,
      role: entry.role,
      displayName: entry.name,
      createdAt: now,
    })),
  );
}

/** Characters on a shoot, with their series, in the order they were added. */
async function listCharacters(
  db: ReturnType<typeof createD1Database>,
  sortieId: number,
): Promise<Array<{ id: number; name: string; series: string | null }>> {
  return db
    .select({
      id: schema.characters.id,
      name: schema.characters.name,
      series: schema.series.name,
    })
    .from(schema.sortieCharacters)
    .innerJoin(
      schema.characters,
      eq(schema.characters.id, schema.sortieCharacters.characterId),
    )
    .leftJoin(schema.series, eq(schema.series.id, schema.characters.seriesId))
    .where(eq(schema.sortieCharacters.sortieId, sortieId))
    .orderBy(asc(schema.sortieCharacters.position));
}

/** The cast, grouped later by role on the client. */
async function listCast(
  db: ReturnType<typeof createD1Database>,
  sortieId: number,
): Promise<
  Array<{
    id: number;
    role: schema.SortieRole;
    name: string;
    hasAccount: boolean;
  }>
> {
  const rows = await db
    .select({
      id: schema.sortieCast.id,
      role: schema.sortieCast.role,
      displayName: schema.sortieCast.displayName,
      userName: schema.users.name,
    })
    .from(schema.sortieCast)
    .leftJoin(schema.users, eq(schema.users.id, schema.sortieCast.userId))
    .where(eq(schema.sortieCast.sortieId, sortieId))
    .orderBy(asc(schema.sortieCast.id));
  return rows.map((row) => ({
    id: row.id,
    role: row.role,
    name: row.userName ?? row.displayName,
    hasAccount: row.userName !== null,
  }));
}

/**
 * A request may name a photographer, but the plan can also start as a
 * self-managed shoot: the creator holds the lead role until someone accepts an
 * invite.
 */
async function leadOf(
  db: Database,
  user: StudioUser,
  {
    handle,
    email,
  }: { handle?: string | undefined; email?: string | undefined },
): Promise<{ id: string; name: string | null }> {
  if (handle) return leadAt(db, user, handle);
  if (!email) return user;
  const [named] = await db
    .select({ id: schema.users.id, name: schema.users.name })
    .from(schema.users)
    .where(eq(schema.users.email, email))
    .limit(1);
  if (!named) throw new Error("No account found for this photographer email");
  return named;
}

/** Whose page it is, if they take requests. */
async function leadAt(db: Database, user: StudioUser, handle: string) {
  const { photographerProfiles: profiles, users } = schema;
  const [named] = await db
    .select({
      id: users.id,
      name: users.name,
      acceptRequests: profiles.acceptRequests,
    })
    .from(profiles)
    .innerJoin(users, eq(users.id, profiles.userId))
    .where(eq(profiles.slug, handle))
    .limit(1);
  if (!named) throw new Error("No photographer has this page any more");
  if (!named.acceptRequests && named.id !== user.id) {
    throw new Error("This photographer is not taking requests right now");
  }
  return named;
}

async function insertCharacters(
  db: Database,
  sortieId: number,
  entries: readonly CharacterEntry[],
): Promise<void> {
  const ids = await resolveCharacters(db, entries);
  if (ids.length === 0) return;
  await db
    .insert(schema.sortieCharacters)
    .values(
      ids.map((characterId, position) => ({ sortieId, characterId, position })),
    );
}

/** The answer to a sortie that was sent again, as the first one got lost. */
async function createdBefore(
  db: Database,
  user: StudioUser,
  shareToken: string,
) {
  const { sorties } = schema;
  const [sortie] = await db
    .select()
    .from(sorties)
    .where(
      and(eq(sorties.shareToken, shareToken), eq(sorties.clientId, user.id)),
    )
    .limit(1);
  if (!sortie) throw new Error("Failed to create sortie");
  return sortie;
}

async function implCreateSortie(
  user: StudioUser,
  rawInput: CreateSortieInputType,
) {
  const {
    photographerEmail,
    photographerHandle,
    window,
    invitees,
    shareToken = createShareToken(),
    ...input
  } = read(NewSortie, rawInput);
  const db = createD1Database();
  const isShoot = input.kind === "shoot";
  const lead = await leadOf(
    db,
    user,
    isShoot ? { handle: photographerHandle, email: photographerEmail } : {},
  );
  // There is nobody to ask when you run it yourself.
  const isOwn = lead.id === user.id;
  const now = new Date();
  const [sortie] = await db
    .insert(schema.sorties)
    .values({
      ...input,
      ...window,
      status: isOwn ? "accepted" : "requested",
      photographerId: lead.id,
      clientId: user.id,
      shareToken,
      invitees: serializeInvitees(invitees),
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing({ target: schema.sorties.shareToken })
    .returning();
  if (!sortie) return createdBefore(db, user, shareToken);
  if (!isShoot) return sortie;

  const onSet = castOf([], lead.name ?? "", isOwn ? null : user.name);
  await insertCast(db, sortie.id, onSet, now);
  if (isOwn) return sortie;
  await db.insert(schema.notifications).values({
    userId: lead.id,
    type: "sortie_requested",
    title: "New sortie request",
    message: `${user.name} requested: ${input.title}`,
    relatedId: sortie.id,
    relatedType: "sortie",
    createdAt: now,
  });
  return sortie;
}

/** What a shoot is of, and who is named for it, by one of the two who own it. */
async function implSetShoot(user: StudioUser, rawInput: unknown) {
  const { sortieId, characters, cast } = read(Shoot, rawInput);
  const db = createD1Database();
  const { sorties, sortieCast, sortieCharacters, users } = schema;
  const [sortie] = await db
    .select()
    .from(sorties)
    .where(eq(sorties.id, sortieId))
    .limit(1);
  if (
    sortie?.kind !== "shoot" ||
    (await standingOf(db, sortie, user.id)) !== "owner"
  ) {
    throw new Error("Not found");
  }
  const [lead] = await db
    .select({ name: users.name })
    .from(users)
    .where(eq(users.id, sortie.photographerId))
    .limit(1);
  // Who joined with an account stays: only they leave.
  const joined: CastEntry[] = (await listCast(db, sortieId)).filter(
    ({ hasAccount }) => hasAccount,
  );
  const named = castOf([...joined, ...cast], lead?.name ?? "", null).filter(
    (entry) => !joined.includes(entry),
  );
  const now = new Date();
  await db
    .delete(sortieCharacters)
    .where(eq(sortieCharacters.sortieId, sortieId));
  await insertCharacters(db, sortieId, characters);
  await db
    .delete(sortieCast)
    .where(and(eq(sortieCast.sortieId, sortieId), isNull(sortieCast.userId)));
  await insertCast(db, sortieId, named, now);
  await db
    .update(sorties)
    .set({
      characterName: charactersLine(normalizeCharacters(characters)),
      updatedAt: now,
    })
    .where(eq(sorties.id, sortieId));
}

/**
 * Public recap: anyone holding the token sees the shoot, never the account.
 * The token is the capability; no session is involved.
 */
async function implGetSharedSortie(tokenRaw: string) {
  const token = read(ShareToken, tokenRaw);
  const db = createD1Database();
  const rows = await db
    .select()
    .from(schema.sorties)
    .where(eq(schema.sorties.shareToken, token))
    .limit(1);
  const sortie = rows[0];
  if (!sortie) {
    return null;
  }
  const photos = await db
    .select({
      id: schema.sortiePhotos.id,
      contentType: schema.sortiePhotos.contentType,
      size: schema.sortiePhotos.size,
    })
    .from(schema.sortiePhotos)
    .where(eq(schema.sortiePhotos.sortieId, sortie.id))
    .orderBy(asc(schema.sortiePhotos.id));
  const photographer = await db
    .select({ name: schema.users.name })
    .from(schema.users)
    .where(eq(schema.users.id, sortie.photographerId))
    .limit(1);
  const client = await db
    .select({ name: schema.users.name })
    .from(schema.users)
    .where(eq(schema.users.id, sortie.clientId))
    .limit(1);
  const members = await membersOf(db, sortie);
  return {
    id: sortie.id,
    kind: sortie.kind,
    title: sortie.title,
    description: sortie.description,
    status: sortie.status,
    characterName: sortie.characterName,
    shootingDate: sortie.shootingDate,
    timezone: sortie.timezone,
    locationName: sortie.locationName,
    locationQuery: sortie.locationQuery,
    locationLat: sortie.locationLat,
    locationLng: sortie.locationLng,
    shareToken: sortie.shareToken,
    convention: sortie.convention,
    windowStart: sortie.windowStart,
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

/** Public linktree-style profile for a photographer slug. */
async function implGetPublicProfile(slugRaw: string) {
  const slug = read(HandleText, slugRaw);
  const db = createD1Database();
  const rows = await db
    .select({
      userId: schema.photographerProfiles.userId,
      headline: schema.photographerProfiles.headline,
      bio: schema.photographerProfiles.bio,
      location: schema.photographerProfiles.location,
      instagram: schema.photographerProfiles.instagram,
      links: schema.photographerProfiles.links,
      acceptRequests: schema.photographerProfiles.acceptRequests,
      name: schema.users.name,
      image: schema.users.image,
    })
    .from(schema.photographerProfiles)
    .innerJoin(
      schema.users,
      eq(schema.users.id, schema.photographerProfiles.userId),
    )
    .where(eq(schema.photographerProfiles.slug, slug))
    .limit(1);
  const profile = rows[0];
  if (!profile) {
    return null;
  }
  const base = db
    .select({
      id: schema.sorties.id,
      title: schema.sorties.title,
      characterName: schema.sorties.characterName,
      shootingDate: schema.sorties.shootingDate,
      timezone: schema.sorties.timezone,
      locationName: schema.sorties.locationName,
      status: schema.sorties.status,
    })
    .from(schema.sorties)
    .where(
      and(
        eq(schema.sorties.photographerId, profile.userId),
        eq(schema.sorties.kind, "shoot"),
        // A request is between two people until the photographer accepts it.
        inArray(schema.sorties.status, ["accepted", "scheduled"]),
      ),
    )
    .orderBy(desc(schema.sorties.shootingDate));
  const upcoming = await base.limit(8);
  const pastRows = await db
    .select({
      id: schema.sorties.id,
      title: schema.sorties.title,
      characterName: schema.sorties.characterName,
      shootingDate: schema.sorties.shootingDate,
      locationName: schema.sorties.locationName,
      status: schema.sorties.status,
      photoCount: sql<number>`(
          select count(*) from ${schema.sortiePhotos}
          where ${schema.sortiePhotos.sortieId} = ${schema.sorties.id}
        )`.mapWith(Number),
    })
    .from(schema.sorties)
    .where(
      and(
        eq(schema.sorties.photographerId, profile.userId),
        eq(schema.sorties.kind, "shoot"),
        inArray(schema.sorties.status, ["completed", "delivered"]),
      ),
    )
    .orderBy(desc(schema.sorties.shootingDate))
    .limit(12);
  return {
    name: profile.name,
    image: profile.image,
    slug,
    headline: profile.headline,
    bio: profile.bio,
    location: profile.location,
    instagram: profile.instagram,
    links: parseLinks(profile.links),
    acceptRequests: profile.acceptRequests,
    plans: upcoming,
    past: pastRows.map((row) => ({ ...row, photoCount: row.photoCount ?? 0 })),
  };
}

/** The pages of the app itself, which a handle would hide behind. */
const RESERVED_SLUGS = new Set([
  "api",
  "new",
  "profile",
  "rpc",
  "sign-in-failed",
  "sorties",
]);

async function implSaveMyProfile(user: StudioUser, rawInput: unknown) {
  const data = read(Profile, rawInput);
  if (RESERVED_SLUGS.has(data.slug)) {
    throw new Error("This handle is taken");
  }
  const db = createD1Database();
  const [holder] = await db
    .select({ userId: schema.photographerProfiles.userId })
    .from(schema.photographerProfiles)
    .where(eq(schema.photographerProfiles.slug, data.slug))
    .limit(1);
  if (holder && holder.userId !== user.id) {
    throw new Error("This handle is taken");
  }
  await db
    .insert(schema.photographerProfiles)
    .values({
      userId: user.id,
      slug: data.slug,
      headline: data.headline,
      bio: data.bio,
      location: data.location,
      instagram: data.instagram,
      links: JSON.stringify(data.links),
      acceptRequests: data.acceptRequests,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: schema.photographerProfiles.userId,
      set: {
        slug: data.slug,
        headline: data.headline,
        bio: data.bio,
        location: data.location,
        instagram: data.instagram,
        links: JSON.stringify(data.links),
        acceptRequests: data.acceptRequests,
        updatedAt: new Date(),
      },
    });
  return { slug: data.slug };
}

/** What someone who never saved a profile starts from. */
const NO_PROFILE = {
  slug: "",
  headline: "",
  bio: "",
  location: "",
  instagram: "",
  links: "[]",
  acceptRequests: true,
};

async function implGetMyProfile(user: StudioUser) {
  const db = createD1Database();
  const rows = await db
    .select()
    .from(schema.photographerProfiles)
    .where(eq(schema.photographerProfiles.userId, user.id))
    .limit(1);
  const { slug, headline, bio, location, instagram, links, acceptRequests } =
    rows[0] ?? NO_PROFILE;
  return {
    slug,
    headline,
    bio,
    location,
    instagram,
    acceptRequests,
    links: parseLinks(links),
    name: user.name,
  };
}

/** A signed-in visitor claims their seat on a shoot via the share link. */
async function implJoinSharedSortie(user: StudioUser, tokenRaw: string) {
  const token = read(ShareToken, tokenRaw);
  const db = createD1Database();
  const rows = await db
    .select({ id: schema.sorties.id })
    .from(schema.sorties)
    .where(eq(schema.sorties.shareToken, token))
    .limit(1);
  const sortie = rows[0];
  if (!sortie) {
    throw new Error("Not found");
  }
  await db
    .insert(schema.sortieAttendees)
    .values({
      sortieId: sortie.id,
      userId: user.id,
      createdAt: new Date(),
    })
    .onConflictDoNothing();
  return { name: user.name };
}

/** Character search for the picker: name, series, or both. */
async function implSearchCharacters(qRaw: string) {
  const q = read(CharacterQuery, qRaw);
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

async function requireSortieOwner(sortieId: number, user: StudioUser) {
  const db = createD1Database();
  const rows = await db
    .select()
    .from(schema.sorties)
    .where(eq(schema.sorties.id, sortieId))
    .limit(1);
  const sortie = rows[0];
  if (
    !sortie ||
    (sortie.photographerId !== user.id && sortie.clientId !== user.id)
  ) {
    throw new Error("Not found");
  }
  return { db, sortie };
}

/**
 * Invitations are links, not usernames: the creator picks a role and gets a
 * URL that grants it on this shoot. The link is the capability — no account
 * lookup, no email.
 */
async function implCreateInvite(user: StudioUser, rawInput: unknown) {
  const data = read(NewInvite, rawInput);
  const { db, sortie } = await requireSortieOwner(data.sortieId, user);
  const now = new Date();
  const expiresAt =
    data.days > 0
      ? new Date(now.getTime() + data.days * 24 * 60 * 60 * 1000)
      : null;
  const inserted = await db
    .insert(schema.sortieInvites)
    .values({
      sortieId: sortie.id,
      token: createInviteToken(),
      role: data.role,
      label: data.label,
      expiresAt,
      createdBy: user.id,
      createdAt: now,
    })
    .returning();
  const row = inserted[0];
  if (!row) {
    throw new Error("Failed to create invite");
  }
  return row;
}

async function implRevokeInvite(user: StudioUser, rawInput: unknown) {
  const data = read(RevokedInvite, rawInput);
  const { db } = await requireSortieOwner(data.sortieId, user);
  const revoked = await db
    .update(schema.sortieInvites)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(schema.sortieInvites.id, data.inviteId),
        eq(schema.sortieInvites.sortieId, data.sortieId),
      ),
    )
    .returning({ id: schema.sortieInvites.id });
  if (revoked.length === 0) {
    throw new Error("Not found");
  }
  return { ok: true as const };
}

/** Accepting a link adds you to the cast with the role it carried. */
async function implJoinByInvite(user: StudioUser, rawInput: unknown) {
  const data = read(UsedInvite, rawInput);
  const db = createD1Database();
  const shared = await db
    .select({ id: schema.sorties.id })
    .from(schema.sorties)
    .where(eq(schema.sorties.shareToken, data.shareToken))
    .limit(1);
  const sortie = shared[0];
  if (!sortie) {
    throw new Error("Not found");
  }
  const rows = await db
    .select()
    .from(schema.sortieInvites)
    .where(eq(schema.sortieInvites.token, data.inviteToken))
    .limit(1);
  const invite = rows[0];
  // The URL names one shoot and one invite: they have to agree, otherwise a
  // link minted for another shoot could be redeemed through this recap.
  if (!invite || invite.sortieId !== sortie.id) {
    throw new Error("This invitation is no longer valid");
  }
  if (!isInviteUsable(invite)) {
    throw new Error("This invitation is no longer valid");
  }
  const now = new Date();
  await db
    .insert(schema.sortieCast)
    .values({
      sortieId: sortie.id,
      role: invite.role,
      userId: user.id,
      displayName: user.name,
      createdAt: now,
    })
    .onConflictDoNothing();
  // The recap page counts attendees; keep the two views consistent.
  await db
    .insert(schema.sortieAttendees)
    .values({ sortieId: sortie.id, userId: user.id, createdAt: now })
    .onConflictDoNothing();
  return { role: invite.role, name: user.name };
}

async function implChangeSortieStatus(user: StudioUser, rawInput: unknown) {
  const data = read(NewStatus, rawInput);
  const db = createD1Database();
  const rows = await db
    .select()
    .from(schema.sorties)
    .where(eq(schema.sorties.id, data.id))
    .limit(1);
  const sortie = rows[0];
  // The client follows the shoot; the photographer moves it forward.
  if (sortie?.photographerId !== user.id) {
    throw new Error("Not found");
  }
  const next = data.status;
  // Sent again, as the first answer got lost.
  if (sortie.status === next) return sortie;
  if (
    !canTransition(
      sortie.kind,
      sortie.status,
      next,
      sortie.shootingDate !== null,
    )
  ) {
    throw new Error(`Invalid transition ${sortie.status} → ${next}`);
  }
  const now = new Date();
  const updated = await db
    .update(schema.sorties)
    .set({ status: next, updatedAt: now })
    .where(eq(schema.sorties.id, data.id))
    .returning();
  if (sortie.clientId !== user.id) {
    await db.insert(schema.notifications).values({
      userId: sortie.clientId,
      type: `sortie_${next}`,
      title: "Sortie update",
      message: `${sortie.title} is now ${next}`,
      relatedId: sortie.id,
      relatedType: "sortie",
      createdAt: now,
    });
  }
  const row = updated[0];
  if (!row) {
    throw new Error("Sortie not found");
  }
  return row;
}

async function implListNotifications(user: StudioUser) {
  const db = createD1Database();
  return db
    .select()
    .from(schema.notifications)
    .where(eq(schema.notifications.userId, user.id))
    .orderBy(desc(schema.notifications.id))
    .limit(20);
}

async function implMarkNotificationRead(user: StudioUser, id: number) {
  read(Id, id);
  const db = createD1Database();
  await db
    .update(schema.notifications)
    .set({ isRead: true })
    .where(
      and(
        eq(schema.notifications.id, id),
        eq(schema.notifications.userId, user.id),
      ),
    );
  return { ok: true as const };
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
  return resolveFlags({ binding: env.FLAGS, flags: FLAGS });
}

const call = <A>(fn: () => Promise<A>) =>
  Effect.tryPromise({
    try: fn,
    catch: (cause) =>
      new ApiError({
        message: cause instanceof Error ? cause.message : "Request failed",
      }),
  });

/** `call`, for what is asked behind `SignedIn`. */
const asUser = <A>(fn: (user: StudioUser) => Promise<A>) =>
  Effect.flatMap(CurrentUser, (user) => call(() => fn(user)));

export const handlersLayer = group.toLayer({
  listSorties: () => asUser(implListSorties),
  getSortie: ({ id }) => asUser((user) => implGetSortie(user, id)),
  createSortie: (payload) => asUser((user) => implCreateSortie(user, payload)),
  setShoot: (payload) => asUser((user) => implSetShoot(user, payload)),
  getSharedSortie: ({ token }) => call(() => implGetSharedSortie(token)),
  getConvention: ({ slug }) =>
    Effect.flatMap(Conventions, ({ find }) => find(slug)).pipe(
      Effect.mapError(() => new ApiError({ message: "Reiya did not answer" })),
    ),
  getPublicProfile: ({ slug }) => call(() => implGetPublicProfile(slug)),
  saveMyProfile: (payload) =>
    asUser((user) => implSaveMyProfile(user, payload)),
  getMyProfile: () => asUser(implGetMyProfile),
  joinSharedSortie: ({ token }) =>
    Effect.tap(
      asUser((user) => implJoinSharedSortie(user, token)),
      () => followPeople(token),
    ),
  getPlan: ({ token }) =>
    Effect.flatMap(Visitor, (visitor) => getPlan(token, visitor?.id ?? null)),
  refreshPlan: ({ token, force }) =>
    Effect.flatMap(CurrentUser, ({ id }) => refreshPlan(token, id, force)),
  setWindow: (payload) =>
    Effect.flatMap(CurrentUser, ({ id }) => setWindow(id, payload)),
  setPlace: (payload) =>
    Effect.flatMap(CurrentUser, ({ id }) => setPlace(id, payload)),
  chooseDate: (payload) =>
    Effect.flatMap(CurrentUser, ({ id }) => chooseDate(id, payload)),
  leaveSortie: ({ token }) =>
    Effect.flatMap(CurrentUser, ({ id }) => leaveSortie(id, token)).pipe(
      Effect.tap(() => followPeople(token)),
    ),
  listDeliveries: ({ token }) =>
    Effect.flatMap(CurrentUser, ({ id }) => listDeliveries(id, token)),
  startDelivery: ({ token, files }) =>
    Effect.flatMap(CurrentUser, ({ id }) => startDelivery(id, token, files)),
  finishDelivery: ({ id }) =>
    Effect.flatMap(CurrentUser, (user) => finishDelivery(user.id, id)),
  removeDelivery: ({ id }) =>
    Effect.flatMap(CurrentUser, (user) => removeDelivery(user.id, id)),
  listKnownPeople: () =>
    Effect.flatMap(CurrentUser, ({ id }) => knownPeople(id)),
  getFolder: ({ token }) =>
    Effect.flatMap(CurrentUser, ({ id }) => getFolder(id, token)),
  makeFolder: ({ token }) =>
    Effect.flatMap(CurrentUser, ({ id }) => makeFolder(id, token)),
  dropFolder: ({ token }) =>
    Effect.flatMap(CurrentUser, ({ id }) => dropFolder(id, token)),
  tellOfFiles: ({ token }) =>
    Effect.flatMap(CurrentUser, ({ id }) => tellOfFiles(id, token)),
  searchCharacters: ({ query }) => call(() => implSearchCharacters(query)),
  createInvite: (payload) => asUser((user) => implCreateInvite(user, payload)),
  revokeInvite: (payload) => asUser((user) => implRevokeInvite(user, payload)),
  joinByInvite: (payload) =>
    Effect.tap(
      asUser((user) => implJoinByInvite(user, payload)),
      () => followPeople(payload.shareToken),
    ),
  changeSortieStatus: (payload) =>
    asUser((user) => implChangeSortieStatus(user, payload)),
  listNotifications: () => asUser(implListNotifications),
  markNotificationRead: ({ id }) =>
    asUser((user) => implMarkNotificationRead(user, id)),
  getFlags: () => call(() => implGetFlags()),
});
