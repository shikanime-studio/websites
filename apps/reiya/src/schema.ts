import {
  accounts,
  rateLimits,
  sessions,
  users,
  verifications,
} from "@shikanime-studio/app/auth/tables";
import { relations, sql } from "drizzle-orm";
import {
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

export const licenses = sqliteTable("license", {
  id: text("id").primaryKey().$defaultFn(newId),
  name: text("name").notNull(),
  description: text("description").notNull(),
  imageUrl: text("image_url").notNull(),
  imageWidth: integer("image_width").notNull().default(0),
  imageHeight: integer("image_height").notNull().default(0),
});

export const userLicenses = sqliteTable(
  "user_license",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    licenseId: text("license_id")
      .notNull()
      .references(() => licenses.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [primaryKey({ columns: [t.userId, t.licenseId] })],
);

export const userLicensesRelations = relations(userLicenses, ({ one }) => ({
  user: one(users, {
    fields: [userLicenses.userId],
    references: [users.id],
  }),
  license: one(licenses, {
    fields: [userLicenses.licenseId],
    references: [licenses.id],
  }),
}));

export const characters = sqliteTable("character", {
  id: text("id").primaryKey().$defaultFn(newId),
  name: text("name").notNull(),
  description: text("description").notNull(),
  imageUrl: text("image_url").notNull(),
  imageWidth: integer("image_width").notNull().default(0),
  imageHeight: integer("image_height").notNull().default(0),
});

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
  location: text("location"),
  /** An IANA name, "Europe/Paris". Null when it is not known. */
  timezone: text("timezone"),
  locationLat: real("location_lat"),
  locationLng: real("location_lng"),
  eventType: text("event_type"),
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
  imageUrls: text("image_urls", { mode: "json" })
    .notNull()
    .$type<Array<{ src: string; width: number; height: number }>>()
    .default(sql`'[]'`),
  category: text("category"),
  /** "JPY 1500", or "JPY 1500-3000": see lib/price.ts. */
  priceRange: text("price_range"),
  availabilityStatus: text("availability_status").default("available"),
  makerId: text("maker_id").references(() => makers.id, {
    onDelete: "set null",
  }),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const itemLicenses = sqliteTable(
  "item_license",
  {
    itemId: text("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    licenseId: text("license_id")
      .notNull()
      .references(() => licenses.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.itemId, t.licenseId] })],
);

export const itemLicensesRelations = relations(itemLicenses, ({ one }) => ({
  item: one(items, {
    fields: [itemLicenses.itemId],
    references: [items.id],
  }),
  license: one(licenses, {
    fields: [itemLicenses.licenseId],
    references: [licenses.id],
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
  type: text("type", { enum: ["upvote", "downvote"] }).notNull(),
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

export const notifications = sqliteTable("notification", {
  id: text("id").primaryKey().$defaultFn(newId),
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  relatedId: text("related_id"),
  relatedType: text("related_type"),
  readAt: integer("read_at", { mode: "timestamp" }),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const licenseRelations = relations(licenses, ({ many }) => ({
  characters: many(characters),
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
  licenses: many(itemLicenses),
  votes: many(votes),
}));

export const eventsRelations = relations(events, ({ many }) => ({
  makers: many(eventMakers),
}));

export const charactersRelations = relations(characters, ({ many }) => ({
  licenses: many(licenses),
}));

export interface Schema extends Record<string, unknown> {
  categories: typeof categories;
  users: typeof users;
  sessions: typeof sessions;
  accounts: typeof accounts;
  verifications: typeof verifications;
  userMakers: typeof userMakers;
  userMakersRelations: typeof userMakersRelations;
  userLicenses: typeof userLicenses;
  userLicensesRelations: typeof userLicensesRelations;
  userCharacters: typeof userCharacters;
  userCharactersRelations: typeof userCharactersRelations;
  events: typeof events;
  eventMakers: typeof eventMakers;
  eventMakersRelations: typeof eventMakersRelations;
  licenses: typeof licenses;
  licenseRelations: typeof licenseRelations;
  characters: typeof characters;
  makers: typeof makers;
  items: typeof items;
  itemLicenses: typeof itemLicenses;
  itemLicensesRelations: typeof itemLicensesRelations;
  votes: typeof votes;
  votesRelations: typeof votesRelations;
  notifications: typeof notifications;
  rateLimits: typeof rateLimits;
  makersRelations: typeof makersRelations;
  itemsRelations: typeof itemsRelations;
  eventsRelations: typeof eventsRelations;
  charactersRelations: typeof charactersRelations;
}
