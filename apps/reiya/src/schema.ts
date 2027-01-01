import {
  accounts,
  rateLimits,
  sessions,
  users,
  verifications,
} from "@shikanime-studio/foundation/auth/tables";
import { relations, sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

export { accounts, rateLimits, sessions, users, verifications };

/** Made up here, unlike the ids of what was there before: "12". */
const newId = () => crypto.randomUUID();

export const categories = sqliteTable("category", {
  id: text("id").primaryKey().$defaultFn(newId),
  name: text("name").notNull().unique(),
  icon: text("icon").notNull(),
});

export const makers = sqliteTable("maker", {
  id: text("id").primaryKey().$defaultFn(newId),
  /** Who writes it. Null for one that came with the database. */
  userId: text("user_id")
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  avatarImageUrl: text("avatar_image_url"),
  avatarImageWidth: integer("avatar_image_width").default(0),
  avatarImageHeight: integer("avatar_image_height").default(0),
  coverImageUrl: text("cover_image_url"),
  coverImageWidth: integer("cover_image_width").default(0),
  coverImageHeight: integer("cover_image_height").default(0),
  links: text("links", { mode: "json" })
    .notNull()
    .$type<Array<string>>()
    .default(sql`'[]'`),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const userMakers = sqliteTable(
  "user_maker",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    makerId: text("maker_id")
      .notNull()
      .references(() => makers.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [primaryKey({ columns: [t.userId, t.makerId] })],
);

export const userMakersRelations = relations(userMakers, ({ one }) => ({
  user: one(users, {
    fields: [userMakers.userId],
    references: [users.id],
  }),
  maker: one(makers, {
    fields: [userMakers.makerId],
    references: [makers.id],
  }),
}));

/** A work that merch and characters are from: an anime, a game, a book. */
export const series = sqliteTable("series", {
  id: text("id").primaryKey().$defaultFn(newId),
  name: text("name").notNull(),
  /** As it is written in Japan. */
  japaneseName: text("japanese_name"),
  description: text("description"),
  imageUrl: text("image_url"),
  imageWidth: integer("image_width").notNull().default(0),
  imageHeight: integer("image_height").notNull().default(0),
  /** How many encyclopedias write about it: the best known come first. */
  articleCount: integer("article_count").notNull().default(0),
});

export const userSeries = sqliteTable(
  "user_series",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    seriesId: text("series_id")
      .notNull()
      .references(() => series.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [primaryKey({ columns: [t.userId, t.seriesId] })],
);

export const userSeriesRelations = relations(userSeries, ({ one }) => ({
  user: one(users, {
    fields: [userSeries.userId],
    references: [users.id],
  }),
  series: one(series, {
    fields: [userSeries.seriesId],
    references: [series.id],
  }),
}));

export const characters = sqliteTable(
  "character",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    name: text("name").notNull(),
    /** As it is written in Japan. */
    japaneseName: text("japanese_name"),
    description: text("description"),
    imageUrl: text("image_url"),
    imageWidth: integer("image_width").notNull().default(0),
    imageHeight: integer("image_height").notNull().default(0),
    /** How many encyclopedias write about it: the best known come first. */
    articleCount: integer("article_count").notNull().default(0),
  },
  (t) => [index("character_best_known").on(t.articleCount, t.id)],
);

export const userCharacters = sqliteTable(
  "user_character",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    characterId: text("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [primaryKey({ columns: [t.userId, t.characterId] })],
);

export const userCharactersRelations = relations(userCharacters, ({ one }) => ({
  user: one(users, {
    fields: [userCharacters.userId],
    references: [users.id],
  }),
  character: one(characters, {
    fields: [userCharacters.characterId],
    references: [characters.id],
  }),
}));

export const events = sqliteTable("event", {
  id: text("id").primaryKey().$defaultFn(newId),
  /** Its address, "japan-expo-paris-2027". Other apps point at it: keep it. */
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  imageUrl: text("image_url"),
  imageWidth: integer("image_width").notNull().default(0),
  imageHeight: integer("image_height").notNull().default(0),
  /** The first and last days it is open, "YYYY-MM-DD", in its own zone. */
  startsOn: text("starts_on").notNull(),
  endsOn: text("ends_on").notNull(),
  /** The hall, or the city. Null when it is only online. */
  locationName: text("location_name"),
  /** An IANA name, "Europe/Paris". Null when it is not known. */
  timezone: text("timezone"),
  locationLat: real("location_lat"),
  locationLng: real("location_lng"),
  kind: text("kind"),
  websiteUrl: text("website_url"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const eventMakers = sqliteTable(
  "event_maker",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    makerId: text("maker_id")
      .notNull()
      .references(() => makers.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.makerId] })],
);

export const eventMakersRelations = relations(eventMakers, ({ one }) => ({
  event: one(events, {
    fields: [eventMakers.eventId],
    references: [events.id],
  }),
  maker: one(makers, {
    fields: [eventMakers.makerId],
    references: [makers.id],
  }),
}));

export const items = sqliteTable("item", {
  id: text("id").primaryKey().$defaultFn(newId),
  name: text("name").notNull(),
  description: text("description"),
  images: text("images", { mode: "json" })
    .notNull()
    .$type<Array<{ src: string; width: number; height: number }>>()
    .default(sql`'[]'`),
  categoryId: text("category_id").references(() => categories.id, {
    onDelete: "set null",
  }),
  /** Where its maker sells it. */
  shopUrl: text("shop_url"),
  /** When the studio took it down. Null while everybody sees it. */
  hiddenSince: integer("hidden_since", { mode: "timestamp" }),
  /** "JPY 1500", or "JPY 1500-3000": see lib/price.ts. */
  price: text("price"),
  availability: text("availability", { enum: ["available", "unavailable"] })
    .notNull()
    .default("available"),
  makerId: text("maker_id").references(() => makers.id, {
    onDelete: "set null",
  }),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

/** A picture of a piece. One that no piece took is erased after a day. */
export const itemPictures = sqliteTable(
  "item_picture",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    itemId: text("item_id").references(() => items.id, { onDelete: "cascade" }),
    /** A JPEG in Base64, which D1 hands over much faster than bytes. */
    content: text("content").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (t) => [
    index("item_picture_item").on(t.itemId, t.createdAt),
    index("item_picture_user").on(t.userId),
    // Adds them up without reading the pictures.
    index("item_picture_size").on(t.sizeBytes),
  ],
);

/** What someone said is wrong with a piece. It goes once it is settled. */
export const itemReports = sqliteTable(
  "item_report",
  {
    itemId: text("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    sentBy: text("sent_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    reason: text("reason").notNull(),
    sentAt: integer("sent_at", { mode: "timestamp" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.itemId, t.sentBy] })],
);

export const itemSeries = sqliteTable(
  "item_series",
  {
    itemId: text("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    seriesId: text("series_id")
      .notNull()
      .references(() => series.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.itemId, t.seriesId] })],
);

export const itemSeriesRelations = relations(itemSeries, ({ one }) => ({
  item: one(items, {
    fields: [itemSeries.itemId],
    references: [items.id],
  }),
  series: one(series, {
    fields: [itemSeries.seriesId],
    references: [series.id],
  }),
}));

export const votes = sqliteTable("vote", {
  id: text("id").primaryKey().$defaultFn(newId),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  itemId: text("item_id")
    .notNull()
    .references(() => items.id, { onDelete: "cascade" }),
  direction: text("direction", { enum: ["up", "down"] }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const votesRelations = relations(votes, ({ one }) => ({
  user: one(users, {
    fields: [votes.userId],
    references: [users.id],
  }),
  item: one(items, {
    fields: [votes.itemId],
    references: [items.id],
  }),
}));

export const makersRelations = relations(makers, ({ many }) => ({
  items: many(items),
  events: many(eventMakers),
}));

export const itemsRelations = relations(items, ({ one, many }) => ({
  maker: one(makers, {
    fields: [items.makerId],
    references: [makers.id],
  }),
  series: many(itemSeries),
  votes: many(votes),
}));

export const eventsRelations = relations(events, ({ many }) => ({
  makers: many(eventMakers),
}));

/** The series that a character is in. */
export const characterSeries = sqliteTable(
  "character_series",
  {
    characterId: text("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    seriesId: text("series_id")
      .notNull()
      .references(() => series.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.characterId, t.seriesId] }),
    index("character_series_characters").on(t.seriesId),
  ],
);

/** Somewhere that series and characters come from: see lib/sources. */
export const sources = sqliteTable("source", {
  /** Its name in the code, "wikidata", as there is one of each. */
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  websiteUrl: text("website_url").notNull(),
  /** What allows its data to be used here. */
  licenseName: text("license_name").notNull(),
  licenseUrl: text("license_url").notNull(),
  /** Where to go on reading. Only the source knows what it says. */
  cursor: text("cursor"),
});

/** What a source said of something in Reiya. */
export const sourceEntries = sqliteTable(
  "source_entry",
  {
    sourceId: text("source_id")
      .notNull()
      .references(() => sources.id, { onDelete: "cascade" }),
    /** Its name at the source: "Q1046742". */
    externalId: text("external_id").notNull(),
    /** Its page at the source. */
    sourceUrl: text("source_url").notNull(),
    /**
     * What it became, in one of these. All are null once someone took that out
     * of Reiya, so that it is not brought back.
     */
    seriesId: text("series_id").references(() => series.id, {
      onDelete: "set null",
    }),
    characterId: text("character_id").references(() => characters.id, {
      onDelete: "set null",
    }),
    /** All of it, to tell what the source changed from what someone did. */
    content: text("content", { mode: "json" }).notNull().$type<unknown>(),
    changedAt: integer("changed_at", { mode: "timestamp" }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.sourceId, t.externalId] }),
    index("source_entry_series").on(t.seriesId),
    index("source_entry_character").on(t.characterId),
    check(
      "source_entry_one_thing",
      sql`${t.seriesId} IS NULL OR ${t.characterId} IS NULL`,
    ),
  ],
);

/** Each time that a source was read, for three months. */
export const sourceRuns = sqliteTable(
  "source_run",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    sourceId: text("source_id")
      .notNull()
      .references(() => sources.id, { onDelete: "cascade" }),
    startedAt: integer("started_at", { mode: "timestamp" }).notNull(),
    finishedAt: integer("finished_at", { mode: "timestamp" }),
    state: text("state", { enum: ["running", "finished", "failed"] }).notNull(),
    addedCount: integer("added_count").notNull().default(0),
    changedCount: integer("changed_count").notNull().default(0),
    errorMessage: text("error_message"),
  },
  (t) => [index("source_run_latest").on(t.sourceId, t.startedAt)],
);

export interface Schema extends Record<string, unknown> {
  categories: typeof categories;
  users: typeof users;
  sessions: typeof sessions;
  accounts: typeof accounts;
  verifications: typeof verifications;
  userMakers: typeof userMakers;
  userMakersRelations: typeof userMakersRelations;
  userSeries: typeof userSeries;
  userSeriesRelations: typeof userSeriesRelations;
  userCharacters: typeof userCharacters;
  userCharactersRelations: typeof userCharactersRelations;
  events: typeof events;
  eventMakers: typeof eventMakers;
  eventMakersRelations: typeof eventMakersRelations;
  series: typeof series;
  characters: typeof characters;
  makers: typeof makers;
  items: typeof items;
  itemPictures: typeof itemPictures;
  itemReports: typeof itemReports;
  itemSeries: typeof itemSeries;
  itemSeriesRelations: typeof itemSeriesRelations;
  votes: typeof votes;
  votesRelations: typeof votesRelations;
  characterSeries: typeof characterSeries;
  sources: typeof sources;
  sourceEntries: typeof sourceEntries;
  sourceRuns: typeof sourceRuns;
  rateLimits: typeof rateLimits;
  makersRelations: typeof makersRelations;
  itemsRelations: typeof itemsRelations;
  eventsRelations: typeof eventsRelations;
}
