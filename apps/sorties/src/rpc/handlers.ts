import type { BooleanFlags } from "@shikanime-studio/flags";
import type { CastEntry, CharacterEntry } from "../lib/cast";
import type { SortieStatus } from "../schema";
import type { CreateSortieInputType } from "./contract";
import { and, asc, desc, eq, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { Effect } from "effect";
import { z } from "zod";
import {
  createInviteToken,
  isInviteToken,
  isInviteUsable,
  normalizeCast,
  normalizeCharacters,
} from "../lib/cast";
import { createD1Database } from "../lib/db";
import { getSessionUser } from "../lib/session";
import { createShareToken, serializeInvitees } from "../lib/sharing";
import { canTransition, isSortieStatus } from "../lib/sortie";
import * as schema from "../schema";
import { ApiError, group, NotSignedIn } from "./contract";
import { membersOf, standingOf } from "./database";
import {
  chooseDate,
  getPlan,
  leaveSortie,
  refreshPlan,
  setWindow,
} from "./plan";

/** Free text is fine only while Intl can actually format with it. */
function isIanaTimezone(value: string): boolean {
  try {
    return Boolean(Intl.DateTimeFormat("en-US", { timeZone: value }));
  } catch {
    return false;
  }
}

const createSchema = z.object({
  kind: z.enum(["shoot", "outing"]),
  window: z
    .object({
      windowStart: z.iso.date(),
      windowDays: z.number(),
      durationMinutes: z.number(),
    })
    .optional(),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).default(""),
  photographerEmail: z.string().trim().toLowerCase().email().optional(),
  characterName: z.string().trim().max(120).default(""),
  shootingDate: z
    .string()
    .trim()
    .regex(
      /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/,
      "Expected YYYY-MM-DD or YYYY-MM-DDTHH:mm",
    )
    .optional(),
  locationName: z.string().trim().max(200).default(""),
  locationQuery: z.string().trim().max(300).default(""),
  locationLat: z.number().finite().min(-90).max(90).optional(),
  locationLng: z.number().finite().min(-180).max(180).optional(),
  timezone: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .default("Europe/Paris")
    .refine(isIanaTimezone, "Unknown timezone"),
  cast: z
    .array(
      z.object({
        role: z.enum(["photographer", "cosplayer", "assistant"]),
        name: z.string().trim().max(80),
      }),
    )
    .max(12)
    .default([]),
  characters: z
    .array(
      z.object({
        name: z.string().trim().max(80),
        series: z.string().trim().max(80).default(""),
      }),
    )
    .max(8)
    .default([]),
  invitees: z
    .array(
      z.object({
        name: z.string().trim().max(80).default(""),
        email: z.string().trim().toLowerCase().email(),
      }),
    )
    .max(20)
    .default([]),
});

const SHARE_TOKEN_PATTERN = /^[a-f0-9]{24}$/;

const requireUser = async (request: Request) => {
  const user = await getSessionUser(request);
  if (!user) {
    throw new Error("Unauthorized");
  }
  return user;
};

async function implGetSession(request: Request) {
  return getSessionUser(request);
}

async function implListSorties(request: Request) {
  const user = await requireUser(request);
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

async function implGetSortie(request: Request, idRaw: string) {
  const id = z.coerce.number().int().positive().parse(idRaw);
  const user = await requireUser(request);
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
    .innerJoin(
      schema.users,
      eq(schema.users.id, schema.sortieAttendees.userId),
    )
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

/** Upserts the series and characters a shoot is photographing. */
async function resolveCharacters(
  db: ReturnType<typeof createD1Database>,
  entries: CharacterEntry[],
): Promise<number[]> {
  const ids: number[] = [];
  const now = new Date();
  for (const entry of normalizeCharacters(entries)) {
    let seriesId: number | null = null;
    if (entry.series.length > 0) {
      const existing = await db
        .select({ id: schema.series.id })
        .from(schema.series)
        .where(eq(schema.series.name, entry.series))
        .limit(1);
      if (existing[0]) {
        seriesId = existing[0].id;
      } else {
        const created = await db
          .insert(schema.series)
          .values({ name: entry.series, createdAt: now })
          .onConflictDoNothing()
          .returning({ id: schema.series.id });
        if (created[0]) {
          seriesId = created[0].id;
        } else {
          const raced = await db
            .select({ id: schema.series.id })
            .from(schema.series)
            .where(eq(schema.series.name, entry.series))
            .limit(1);
          seriesId = raced[0]?.id ?? null;
        }
      }
    }
    const match = await db
      .select({ id: schema.characters.id })
      .from(schema.characters)
      .where(
        and(
          eq(schema.characters.name, entry.name),
          seriesId === null
            ? isNull(schema.characters.seriesId)
            : eq(schema.characters.seriesId, seriesId),
        ),
      )
      .limit(1);
    if (match[0]) {
      ids.push(match[0].id);
    } else {
      const created = await db
        .insert(schema.characters)
        .values({ name: entry.name, seriesId, createdAt: now })
        .onConflictDoNothing()
        .returning({ id: schema.characters.id });
      if (created[0]) {
        ids.push(created[0].id);
        continue;
      }
      const raced = await db
        .select({ id: schema.characters.id })
        .from(schema.characters)
        .where(
          and(
            eq(schema.characters.name, entry.name),
            seriesId === null
              ? isNull(schema.characters.seriesId)
              : eq(schema.characters.seriesId, seriesId),
          ),
        )
        .limit(1);
      if (raced[0]) ids.push(raced[0].id);
    }
  }
  return ids;
}

async function insertCast(
  db: ReturnType<typeof createD1Database>,
  sortieId: number,
  entries: CastEntry[],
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
): Promise<Array<{ id: number; role: schema.SortieRole; name: string }>> {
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
  }));
}

async function implCreateSortie(
  request: Request,
  rawInput: CreateSortieInputType,
) {
  const input = createSchema.parse(rawInput);
  const user = await requireUser(request);
  const db = createD1Database();
  // A request may name a photographer, but the plan can also start as a
  // self-managed shoot: the creator holds the lead role until someone
  // accepts an invite.
  const isShoot = input.kind === "shoot";
  const photographerRow = isShoot && input.photographerEmail
    ? (
        await db
          .select({ id: schema.users.id, name: schema.users.name })
          .from(schema.users)
          .where(eq(schema.users.email, input.photographerEmail))
          .limit(1)
      )[0]
    : { id: user.id, name: user.name };
  if (!photographerRow) {
    throw new Error("No account found for this photographer email");
  }
  const now = new Date();
  const inserted = await db
    .insert(schema.sorties)
    .values({
      kind: input.kind,
      title: input.title,
      description: input.description,
      // There is nobody to ask when you run it yourself.
      status: photographerRow.id === user.id ? "accepted" : "requested",
      ...input.window,
      photographerId: photographerRow.id,
      clientId: user.id,
      characterName: input.characterName,
      shootingDate: input.shootingDate ?? null,
      timezone: input.timezone,
      locationName: input.locationName,
      locationQuery: input.locationQuery,
      locationLat: input.locationLat ?? null,
      locationLng: input.locationLng ?? null,
      shareToken: createShareToken(),
      invitees: serializeInvitees(input.invitees),
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  const sortie = inserted[0];
  if (!sortie) {
    throw new Error("Failed to create sortie");
  }
  if (!isShoot) return sortie;
  const characterIds = await resolveCharacters(db, input.characters);
  if (characterIds.length > 0) {
    await db.insert(schema.sortieCharacters).values(
      characterIds.map((characterId, position) => ({
        sortieId: sortie.id,
        characterId,
        position,
      })),
    );
  }
  const castEntries: CastEntry[] = [...input.cast];
  if (!castEntries.some((entry) => entry.role === "photographer")) {
    castEntries.unshift({
      role: "photographer",
      name: photographerRow.name ?? "",
    });
  }
  if (
    photographerRow.id !== user.id &&
    !castEntries.some((entry) => entry.name === user.name)
  ) {
    // The person who filed the request is on set too.
    castEntries.push({ role: "cosplayer", name: user.name });
  }
  await insertCast(db, sortie.id, castEntries, now);
  if (photographerRow.id === user.id) return sortie;
  await db.insert(schema.notifications).values({
    userId: photographerRow.id,
    type: "sortie_requested",
    title: "New sortie request",
    message: `${user.name} requested: ${input.title}`,
    relatedId: sortie.id,
    relatedType: "sortie",
    createdAt: now,
  });
  return sortie;
}

/**
 * Public recap: anyone holding the token sees the shoot, never the account.
 * The token is the capability; no session is involved.
 */
async function implGetSharedSortie(tokenRaw: string) {
  const token = z.string().regex(SHARE_TOKEN_PATTERN).parse(tokenRaw);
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
    windowStart: sortie.windowStart,
    durationMinutes: sortie.durationMinutes,
    attendees: members
      .filter((member) => member.standing === "member")
      .map((member) => member.name),
    characters: await listCharacters(db, sortie.id),
    cast: await listCast(db, sortie.id),
    photographerName: photographer[0]?.name ?? "Shikanime Studio",
    clientName: client[0]?.name ?? "Client",
    photos,
  };
}

/** Public linktree-style profile for a photographer slug. */
async function implGetPublicProfile(slugRaw: string) {
  const slug = z.string().trim().min(2).max(48).parse(slugRaw);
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
        ne(schema.sorties.status, "refused" as SortieStatus),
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
        inArray(schema.sorties.status, [
          "completed",
          "delivered",
        ] as SortieStatus[]),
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
    links: JSON.parse(profile.links || "[]"),
    acceptRequests: profile.acceptRequests,
    plans: upcoming.filter(
      (item) => !["completed", "delivered"].includes(item.status),
    ),
    past: pastRows.map((row) => ({ ...row, photoCount: row.photoCount ?? 0 })),
  };
}

const implSaveMyProfileSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{2,48}$/),
  headline: z.string().trim().max(120).default(""),
  bio: z.string().trim().max(400).default(""),
  location: z.string().trim().max(120).default(""),
  instagram: z.string().trim().max(64).default(""),
  links: z
    .array(
      z.object({
        label: z.string().trim().max(60),
        url: z.string().trim().url().max(300),
      }),
    )
    .max(8)
    .default([]),
  acceptRequests: z.boolean().default(true),
});

/** The pages of the app itself, which a handle would hide behind. */
const RESERVED_SLUGS = new Set([
  "api",
  "commissions",
  "new",
  "profile",
  "rpc",
  "sorties",
]);

async function implSaveMyProfile(request: Request, rawInput: unknown) {
  const data = implSaveMyProfileSchema.parse(rawInput);
  const user = await getSessionUser(request);
  if (!user) {
    throw new Error("Unauthorized");
  }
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

async function implGetMyProfile(request: Request) {
  const user = await getSessionUser(request);
  if (!user) {
    throw new Error("Unauthorized");
  }
  const db = createD1Database();
  const rows = await db
    .select()
    .from(schema.photographerProfiles)
    .where(eq(schema.photographerProfiles.userId, user.id))
    .limit(1);
  const row = rows[0];
  return {
    slug: row?.slug ?? "",
    headline: row?.headline ?? "",
    bio: row?.bio ?? "",
    location: row?.location ?? "",
    instagram: row?.instagram ?? "",
    links: JSON.parse(row?.links || "[]") as Array<{
      label: string;
      url: string;
    }>,
    acceptRequests: row?.acceptRequests ?? true,
    name: user.name,
  };
}

/** A signed-in visitor claims their seat on a shoot via the share link. */
async function implJoinSharedSortie(request: Request, tokenRaw: string) {
  const token = z.string().regex(SHARE_TOKEN_PATTERN).parse(tokenRaw);
  const user = await getSessionUser(request);
  if (!user) {
    throw new Error("Unauthorized");
  }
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
async function implSearchCharacters(request: Request, qRaw: string) {
  const q = z.string().trim().max(80).parse(qRaw);
  await requireUser(request);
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

async function requireSortieOwner(sortieId: number, request: Request) {
  const user = await requireUser(request);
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
  return { user, db, sortie };
}

/**
 * Invitations are links, not usernames: the creator picks a role and gets a
 * URL that grants it on this shoot. The link is the capability — no account
 * lookup, no email.
 */
const implCreateInviteSchema = z.object({
  sortieId: z.number().int().positive(),
  role: z.enum(["photographer", "cosplayer", "assistant"]),
  label: z.string().trim().max(80).default(""),
  days: z.number().int().min(0).max(365).default(0),
});

async function implCreateInvite(request: Request, rawInput: unknown) {
  const data = implCreateInviteSchema.parse(rawInput);
  const { user, db, sortie } = await requireSortieOwner(
    data.sortieId,
    request,
  );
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

const implRevokeInviteSchema = z.object({
  sortieId: z.number().int().positive(),
  inviteId: z.number().int().positive(),
});

async function implRevokeInvite(request: Request, rawInput: unknown) {
  const data = implRevokeInviteSchema.parse(rawInput);
  const { db } = await requireSortieOwner(data.sortieId, request);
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
const implJoinByInviteSchema = z.object({
  shareToken: z.string().regex(SHARE_TOKEN_PATTERN),
  inviteToken: z.string().refine(isInviteToken, "Bad token"),
});

async function implJoinByInvite(request: Request, rawInput: unknown) {
  const data = implJoinByInviteSchema.parse(rawInput);
  const user = await getSessionUser(request);
  if (!user) {
    throw new Error("Unauthorized");
  }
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

const implChangeSortieStatusSchema = z.object({
  id: z.number().int().positive(),
  status: z.string().refine(isSortieStatus, "Unknown sortie status"),
});

async function implChangeSortieStatus(request: Request, rawInput: unknown) {
  const data = implChangeSortieStatusSchema.parse(rawInput);
  const user = await requireUser(request);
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
  if (!canTransition(
      sortie.kind,
      sortie.status,
      next,
      sortie.shootingDate !== null,
    )) {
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

async function implGetUserPreferences(request: Request) {
  const user = await requireUser(request);
  const db = createD1Database();
  const rows = await db
    .select()
    .from(schema.userPreferences)
    .where(eq(schema.userPreferences.userId, user.id))
    .limit(1);
  return rows[0] ?? null;
}

const implSetUserPreferencesSchema = z.object({
  locale: z.enum(["en", "fr", "ja"]),
});

async function implSetUserPreferences(request: Request, rawInput: unknown) {
  const data = implSetUserPreferencesSchema.parse(rawInput);
  const user = await requireUser(request);
  const db = createD1Database();
  const now = new Date();
  await db
    .insert(schema.userPreferences)
    .values({ userId: user.id, locale: data.locale, updatedAt: now })
    .onConflictDoUpdate({
      target: schema.userPreferences.userId,
      set: { locale: data.locale, updatedAt: now },
    });
  return { locale: data.locale };
}

async function implListNotifications(request: Request) {
  const user = await requireUser(request);
  const db = createD1Database();
  return db
    .select()
    .from(schema.notifications)
    .where(eq(schema.notifications.userId, user.id))
    .orderBy(desc(schema.notifications.id))
    .limit(20);
}

async function implMarkNotificationRead(request: Request, id: number) {
  z.number().int().positive().parse(id);
  const user = await requireUser(request);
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
 * The keys belong to the app named `hikari` in Cloudflare Flagship; the Worker
 * reaches it through the FLAGS binding declared in wrangler.jsonc.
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

const reqOf = (headers: Record<string, string>) =>
  new Request("http://localhost", { headers });

const viewerOf = (headers: Record<string, string>) =>
  Effect.promise(() => getSessionUser(reqOf(headers)));

const signedIn = (headers: Record<string, string>) =>
  Effect.flatMap(viewerOf(headers), (viewer) =>
    viewer ? Effect.succeed(viewer) : Effect.fail(new NotSignedIn()),
  );

export const handlersLayer = group.toLayer({
  getSession: (_payload, options) =>
    call(() => implGetSession(reqOf(options.headers))),
  listSorties: (_payload, options) =>
    call(() => implListSorties(reqOf(options.headers))),
  getSortie: ({ id }, options) =>
    call(() => implGetSortie(reqOf(options.headers), id)),
  createSortie: (payload, options) =>
    call(() => implCreateSortie(reqOf(options.headers), payload)),
  getSharedSortie: ({ token }) =>
    call(() => implGetSharedSortie(token)),
  getPublicProfile: ({ slug }) => call(() => implGetPublicProfile(slug)),
  saveMyProfile: (payload, options) =>
    call(() => implSaveMyProfile(reqOf(options.headers), payload)),
  getMyProfile: (_payload, options) =>
    call(() => implGetMyProfile(reqOf(options.headers))),
  joinSharedSortie: ({ token }, options) =>
    call(() => implJoinSharedSortie(reqOf(options.headers), token)),
  getPlan: ({ token }, options) =>
    Effect.flatMap(viewerOf(options.headers), (viewer) =>
      getPlan(token, viewer?.id ?? null),
    ),
  refreshPlan: ({ token, force }, options) =>
    Effect.flatMap(signedIn(options.headers), (viewer) =>
      refreshPlan(token, viewer.id, force),
    ),
  setWindow: (payload, options) =>
    Effect.flatMap(signedIn(options.headers), (viewer) =>
      setWindow(viewer.id, payload),
    ),
  chooseDate: (payload, options) =>
    Effect.flatMap(signedIn(options.headers), (viewer) =>
      chooseDate(viewer.id, payload),
    ),
  leaveSortie: ({ token }, options) =>
    Effect.flatMap(signedIn(options.headers), (viewer) =>
      leaveSortie(viewer.id, token),
    ),
  searchCharacters: ({ query }, options) =>
    call(() => implSearchCharacters(reqOf(options.headers), query)),
  createInvite: (payload, options) =>
    call(() => implCreateInvite(reqOf(options.headers), payload)),
  revokeInvite: (payload, options) =>
    call(() => implRevokeInvite(reqOf(options.headers), payload)),
  joinByInvite: (payload, options) =>
    call(() => implJoinByInvite(reqOf(options.headers), payload)),
  changeSortieStatus: (payload, options) =>
    call(() => implChangeSortieStatus(reqOf(options.headers), payload)),
  getUserPreferences: (_payload, options) =>
    call(() => implGetUserPreferences(reqOf(options.headers))),
  setUserPreferences: (payload, options) =>
    call(() => implSetUserPreferences(reqOf(options.headers), payload)),
  listNotifications: (_payload, options) =>
    call(() => implListNotifications(reqOf(options.headers))),
  markNotificationRead: ({ id }, options) =>
    call(() => implMarkNotificationRead(reqOf(options.headers), id)),
  getFlags: () => call(() => implGetFlags()),
});
