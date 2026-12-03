import { relations } from "drizzle-orm";
import {
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

/**
 * Sorties — plan an outing with friends by intersecting their calendars.
 *
 * Identity is a Google account, because the Google grant is also what pays for
 * the availability lookup: one consent covers sign-in and free/busy.
 */

export type SortieStatus = "planning" | "scheduled" | "cancelled";
export type SortieRole = "organizer" | "guest";

/* ---------------------------------------------------------------------------
 * better-auth tables (drizzle adapter, `usePlural`)
 * ------------------------------------------------------------------------- */

export const users = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull(),
  image: text("image"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const sessions = sqliteTable("session", {
  id: text("id").primaryKey(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
});

export const accounts = sqliteTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: integer("access_token_expires_at", {
    mode: "timestamp",
  }),
  refreshTokenExpiresAt: integer("refresh_token_expires_at", {
    mode: "timestamp",
  }),
  scope: text("scope"),
  password: text("password"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const verifications = sqliteTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const rateLimits = sqliteTable("rate_limits", {
  id: text("id").primaryKey(),
  key: text("key"),
  count: integer("count"),
  lastRequest: integer("last_request", { mode: "number" }),
});

/* ---------------------------------------------------------------------------
 * Domain
 * ------------------------------------------------------------------------- */

export const sorties = sqliteTable(
  "sorties",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    title: text("title").notNull(),
    note: text("note").notNull().default(""),
    organizerId: text("organizer_id")
      .notNull()
      .references(() => users.id),
    status: text("status")
      .notNull()
      .default("planning")
      .$type<SortieStatus>(),

    placeName: text("place_name").notNull().default(""),
    placeQuery: text("place_query").notNull().default(""),
    placeLat: real("place_lat"),
    placeLng: real("place_lng"),

    /** The zone every slot in this sortie is expressed in. */
    timezone: text("timezone").notNull().default("Europe/Paris"),
    /** First day of the planning window, "YYYY-MM-DD" in `timezone`. */
    horizonStart: text("horizon_start").notNull(),
    /** How many days the planner looks at, inclusive. */
    horizonDays: integer("horizon_days").notNull().default(14),

    /** The single link a friend needs. Rotatable: rewriting it kills the old one. */
    shareToken: text("share_token").notNull(),

    /** Set when the group settles on a window. Epoch ms of the start. */
    proposedStart: integer("proposed_start", { mode: "number" }),
    durationMinutes: integer("duration_minutes").notNull().default(120),

    /** Filled after the calendar event is created. */
    eventId: text("event_id"),
    eventLink: text("event_link"),

    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (t) => [
    uniqueIndex("sorties_share_token_idx").on(t.shareToken),
    index("sorties_organizer_idx").on(t.organizerId),
  ],
);

export const sortieParticipants = sqliteTable(
  "sortie_participants",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sortieId: integer("sortie_id")
      .notNull()
      .references(() => sorties.id, { onDelete: "cascade" }),
    /** Null while an invitee has not signed in yet: the share link is ahead of the person. */
    userId: text("user_id").references(() => users.id),
    role: text("role").notNull().default("guest").$type<SortieRole>(),
    displayName: text("display_name").notNull().default(""),
    email: text("email").notNull().default(""),

    /** When this person's calendar was last read. */
    syncedAt: integer("synced_at", { mode: "number" }),
    /** Why the last read failed, if it did — surfaced, never swallowed. */
    syncError: text("sync_error"),

    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (t) => [
    uniqueIndex("sortie_participants_unique_idx").on(t.sortieId, t.userId),
    index("sortie_participants_sortie_idx").on(t.sortieId),
  ],
);

/** One busy interval, as Google free/busy reported it. */
export const sortieBusy = sqliteTable(
  "sortie_busy",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    participantId: integer("participant_id")
      .notNull()
      .references(() => sortieParticipants.id, { onDelete: "cascade" }),
    startsAt: integer("starts_at", { mode: "number" }).notNull(),
    endsAt: integer("ends_at", { mode: "number" }).notNull(),
    /** The sync run that first saw this interval. */
    firstSeenAt: integer("first_seen_at", { mode: "number" }).notNull(),
  },
  (t) => [index("sortie_busy_participant_idx").on(t.participantId)],
);

/**
 * A window that used to be free and is not any more. Written when a re-sync
 * brings an interval that blocks a slot the group was counting on.
 */
export const sortieConflicts = sqliteTable(
  "sortie_conflicts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sortieId: integer("sortie_id")
      .notNull()
      .references(() => sorties.id, { onDelete: "cascade" }),
    participantId: integer("participant_id")
      .notNull()
      .references(() => sortieParticipants.id, { onDelete: "cascade" }),
    startsAt: integer("starts_at", { mode: "number" }).notNull(),
    endsAt: integer("ends_at", { mode: "number" }).notNull(),
    detectedAt: integer("detected_at", { mode: "number" }).notNull(),
    acknowledgedAt: integer("acknowledged_at", { mode: "number" }),
  },
  (t) => [
    index("sortie_conflicts_sortie_idx").on(t.sortieId),
    uniqueIndex("sortie_conflicts_unique_idx").on(
      t.participantId,
      t.startsAt,
      t.endsAt,
    ),
  ],
);

export const sortieRelations = relations(sorties, ({ many }) => ({
  participants: many(sortieParticipants),
  conflicts: many(sortieConflicts),
}));

export const participantRelations = relations(
  sortieParticipants,
  ({ one, many }) => ({
    sortie: one(sorties, {
      fields: [sortieParticipants.sortieId],
      references: [sorties.id],
    }),
    busy: many(sortieBusy),
  }),
);

export const schema = {
  users,
  sessions,
  accounts,
  verifications,
  rateLimits,
  sorties,
  sortieParticipants,
  sortieBusy,
  sortieConflicts,
};

export type Schema = typeof schema;
