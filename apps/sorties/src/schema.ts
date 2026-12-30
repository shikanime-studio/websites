import {
  accounts,
  rateLimits,
  sessions,
  users,
  verifications,
} from "@shikanime-studio/app/auth/tables";
import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { SORTIE_ROLES } from "./lib/cast";
import { SORTIE_KINDS, SORTIE_STATUSES } from "./lib/sortie/sortie";

export { accounts, rateLimits, sessions, users, verifications };

const newId = () => crypto.randomUUID();

/** A shoot is a sortie with a photographer; an outing is one with friends. */
export type SortieKind = (typeof SORTIE_KINDS)[number];

/** Who someone is on a shoot: the roles a group shoot can hold. */
export type SortieRole = (typeof SORTIE_ROLES)[number];

export type SortieStatus = (typeof SORTIE_STATUSES)[number];

/** One plan: a place, a date, and the people who go. */
export const sorties = sqliteTable(
  "sortie",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    title: text("title").notNull(),
    description: text("description"),
    status: text("status", { enum: SORTIE_STATUSES })
      .notNull()
      .default("requested"),
    /** Who leads it: the photographer of a shoot, or who plans an outing. */
    ledBy: text("led_by")
      .notNull()
      .references(() => users.id, { onDelete: "no action" }),
    requestedBy: text("requested_by")
      .notNull()
      .references(() => users.id, { onDelete: "no action" }),
    /** The characters in one line, as lists and searches show them. */
    characterNames: text("character_names"),
    /** A day, or a time on the clock of `timezone`: "YYYY-MM-DDTHH:mm". */
    startsLocal: text("starts_local"),
    timezone: text("timezone").notNull().default("Europe/Paris"),
    locationName: text("location_name"),
    locationAddress: text("location_address"),
    locationLat: real("location_lat"),
    locationLng: real("location_lng"),
    shareToken: text("share_token").notNull(),
    /** Who was invited by email, as `Guest` of the contract. */
    guests: text("guests", { mode: "json" })
      .$type<unknown>()
      .notNull()
      .default([]),
    kind: text("kind", { enum: SORTIE_KINDS }).notNull().default("shoot"),
    /** First day to look for a date in, "YYYY-MM-DD". Null: nobody is asking. */
    windowStartsOn: text("window_starts_on"),
    windowDays: integer("window_days").notNull().default(14),
    durationMinutes: integer("duration_minutes").notNull().default(120),
    /** When the date was last chosen from the calendars. */
    dateChosenAt: integer("date_chosen_at", { mode: "timestamp" }),
    /** The Google Calendar event, once written. */
    googleEventId: text("google_event_id"),
    googleEventUrl: text("google_event_url"),
    /** The convention it goes to, by its name in the addresses of Reiya. */
    convention: text("convention_slug"),
    deliveryReadyAt: integer("delivery_ready_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (t) => [
    index("sortie_led_by").on(t.ledBy),
    index("sortie_requested_by").on(t.requestedBy),
    uniqueIndex("sortie_share_token").on(t.shareToken),
  ],
);

export const sortieAttendees = sqliteTable(
  "sortie_attendee",
  {
    sortieId: text("sortie_id")
      .notNull()
      .references(() => sorties.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [primaryKey({ columns: [t.sortieId, t.userId] })],
);

export const sortieLocations = sqliteTable(
  "sortie_location",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    sortieId: text("sortie_id")
      .notNull()
      .references(() => sorties.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lat: real("lat").notNull(),
    lng: real("lng").notNull(),
    accuracyMeters: real("accuracy_meters"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [uniqueIndex("sortie_location_user").on(t.sortieId, t.userId)],
);

/** A franchise or work: "Genshin Impact", "Frieren". */
export const series = sqliteTable(
  "series",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    name: text("name").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (t) => [uniqueIndex("series_name").on(t.name)],
);

/** A character, optionally belonging to a series. */
export const characters = sqliteTable(
  "character",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    name: text("name").notNull(),
    seriesId: text("series_id").references(() => series.id, {
      onDelete: "no action",
    }),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (t) => [
    uniqueIndex("character_name").on(t.name, t.seriesId),
    // UNIQUE(name, series_id) cannot dedupe rows without a series: SQLite
    // treats NULLs as distinct, so the bare name needs its own partial index.
    uniqueIndex("character_name_alone")
      .on(t.name)
      .where(sql`series_id is null`),
    index("character_series").on(t.seriesId),
  ],
);

/** What a shoot is photographing. A group shoot can list several. */
export const sortieCharacters = sqliteTable(
  "sortie_character",
  {
    sortieId: text("sortie_id")
      .notNull()
      .references(() => sorties.id, { onDelete: "cascade" }),
    characterId: text("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.sortieId, t.characterId] })],
);

/**
 * The cast. `userId` is set once someone joins through an invite; a cosplayer
 * without an account still has a row, because the shoot needs their name.
 */
export const sortieCast = sqliteTable(
  "sortie_cast",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    sortieId: text("sortie_id")
      .notNull()
      .references(() => sorties.id, { onDelete: "cascade" }),
    role: text("role", { enum: SORTIE_ROLES }).notNull(),
    userId: text("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    displayName: text("display_name"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (t) => [
    uniqueIndex("sortie_cast_user").on(t.sortieId, t.role, t.userId),
    index("sortie_cast_sortie").on(t.sortieId),
  ],
);

/** A shareable link that grants a role on one shoot, with an optional expiry. */
export const sortieInvites = sqliteTable(
  "sortie_invite",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    sortieId: text("sortie_id")
      .notNull()
      .references(() => sorties.id, { onDelete: "cascade" }),
    token: text("token").notNull(),
    role: text("role", { enum: SORTIE_ROLES }).notNull(),
    label: text("label"),
    expiresAt: integer("expires_at", { mode: "timestamp" }),
    revokedAt: integer("revoked_at", { mode: "timestamp" }),
    createdBy: text("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "no action" }),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (t) => [
    uniqueIndex("sortie_invite_token").on(t.token),
    index("sortie_invite_sortie").on(t.sortieId),
  ],
);

export const sortiePhotos = sqliteTable(
  "sortie_photo",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    sortieId: text("sortie_id")
      .notNull()
      .references(() => sorties.id, { onDelete: "cascade" }),
    objectKey: text("object_key").notNull(),
    contentType: text("content_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    uploadedBy: text("uploaded_by")
      .notNull()
      .references(() => users.id, { onDelete: "no action" }),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (t) => [index("sortie_photo_sortie").on(t.sortieId)],
);

/** The last time a person's calendar was read for one sortie. */
export const sortieCalendars = sqliteTable(
  "sortie_calendar",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    sortieId: text("sortie_id")
      .notNull()
      .references(() => sorties.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Null until a read succeeds: unknown is never the same as free. */
    readAt: integer("read_at", { mode: "timestamp" }),
    /** When it could not be read, unless it could since. */
    failedAt: integer("failed_at", { mode: "timestamp" }),
  },
  (t) => [uniqueIndex("sortie_calendar_user").on(t.sortieId, t.userId)],
);

/** Busy times only, as Google free/busy reports them: never a title. */
export const sortieBusyTimes = sqliteTable(
  "sortie_busy_time",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    calendarId: text("calendar_id")
      .notNull()
      .references(() => sortieCalendars.id, { onDelete: "cascade" }),
    startsAt: integer("starts_at", { mode: "timestamp" }).notNull(),
    endsAt: integer("ends_at", { mode: "timestamp" }).notNull(),
    firstSeenAt: integer("first_seen_at", { mode: "timestamp" }).notNull(),
  },
  (t) => [index("sortie_busy_time_calendar").on(t.calendarId)],
);

/** The files of a sortie that were sent with Transfert, which keeps them. */
export const sortieDeliveries = sqliteTable(
  "sortie_delivery",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    sortieId: text("sortie_id")
      .notNull()
      .references(() => sorties.id, { onDelete: "cascade" }),
    /** Its id in Transfert, which is the end of its link. */
    transferId: text("transfer_id").notNull(),
    sentBy: text("sent_by")
      .notNull()
      .references(() => users.id, { onDelete: "no action" }),
    fileCount: integer("file_count").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    /** Since when all the files are there. Until then only the sender knows. */
    readyAt: integer("ready_at", { mode: "timestamp" }),
  },
  (t) => [
    uniqueIndex("sortie_delivery_transfer").on(t.transferId),
    index("sortie_delivery_sortie").on(t.sortieId),
  ],
);

/** The project whose folder holds the files of a sortie, instead of transfers. */
export const sortieProjects = sqliteTable("sortie_project", {
  sortieId: text("sortie_id")
    .primaryKey()
    .references(() => sorties.id, { onDelete: "cascade" }),
  /** Its id in Accounts, and in Transfert. */
  projectId: text("project_id").notNull(),
  /** Who owns the project, in whose name its people are changed. */
  createdBy: text("created_by")
    .notNull()
    .references(() => users.id, { onDelete: "no action" }),
  /** Who Sorties put in the project, and as what. See `src/lib/delivery/seats.ts`. */
  members: text("members", { mode: "json" })
    .$type<unknown>()
    .notNull()
    .default([]),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const photographerProfiles = sqliteTable(
  "photographer_profile",
  {
    userId: text("user_id")
      .notNull()
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    /** A copy of the one in Accounts. Null until they choose one there. */
    handle: text("handle"),
    headline: text("headline"),
    bio: text("bio"),
    location: text("location"),
    instagramHandle: text("instagram_handle"),
    links: text("links", { mode: "json" })
      .$type<unknown>()
      .notNull()
      .default([]),
    /** Whether others can ask for a shoot. */
    requestPolicy: text("request_policy", { enum: ["open", "closed"] })
      .notNull()
      .default("open"),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [uniqueIndex("photographer_profile_handle").on(t.handle)],
);

export interface Schema extends Record<string, unknown> {
  users: typeof users;
  sessions: typeof sessions;
  accounts: typeof accounts;
  verifications: typeof verifications;
  sorties: typeof sorties;
  sortieAttendees: typeof sortieAttendees;
  sortieLocations: typeof sortieLocations;
  sortiePhotos: typeof sortiePhotos;
  series: typeof series;
  characters: typeof characters;
  sortieCharacters: typeof sortieCharacters;
  sortieCast: typeof sortieCast;
  sortieInvites: typeof sortieInvites;
  sortieCalendars: typeof sortieCalendars;
  sortieBusyTimes: typeof sortieBusyTimes;
  sortieDeliveries: typeof sortieDeliveries;
  sortieProjects: typeof sortieProjects;
  rateLimits: typeof rateLimits;
  photographerProfiles: typeof photographerProfiles;
}
