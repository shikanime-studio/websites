import type { NewsApp, NewsWords } from "@shikanime-studio/accounts-sdk/news";
import { relations, sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const users = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull(),
  image: text("image"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  role: text("role"),
  banned: integer("banned", { mode: "boolean" }),
  banReason: text("ban_reason"),
  banExpires: integer("ban_expires", { mode: "timestamp" }),
  /** Their handle, one for every app. Null until they choose one. */
  username: text("username").unique(),
});

export { sentEmails } from "@shikanime-studio/email/tables";

/** What someone chose for their account. Nothing is here until they do. */
export const userSettings = sqliteTable("user_settings", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  /** When they agreed to be found by their name. Empty while they do not. */
  findableSince: integer("findable_since", { mode: "timestamp" }),
  /** When they asked to get news by email. Empty while they do not. */
  emailNewsSince: integer("email_news_since", { mode: "timestamp" }),
  /** The language of those emails, which no page is there to know. */
  emailNewsLanguage: text("email_news_language", { enum: ["en", "fr", "ja"] }),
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
  impersonatedBy: text("impersonated_by"),
  /** Of the projects that were here. Nothing writes it any more. */
  activeOrganizationId: text("active_organization_id"),
});

/**
 * Projects moved to Fade. This table and the two below only hold what was
 * copied from here, until someone checked that everything arrived.
 */
export const projects = sqliteTable("project", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  /** Nobody sees it. Better Auth wants one, so it is another id. */
  slug: text("slug").notNull().unique(),
  logo: text("logo"),
  metadata: text("metadata"),
  /** The app that made it, or null for Accounts itself. */
  madeWith: text("made_with"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const projectMembers = sqliteTable(
  "project_member",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["owner", "editor", "viewer"] }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    uniqueIndex("project_member_once").on(table.projectId, table.userId),
    uniqueIndex("project_member_owner")
      .on(table.projectId)
      .where(sql`${table.role} = 'owner'`),
    index("project_member_user").on(table.userId),
  ],
);

export const projectInvitations = sqliteTable(
  "project_invitation",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    role: text("role", { enum: ["editor", "viewer"] }).notNull(),
    status: text("status").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    inviterId: text("inviter_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (table) => [
    index("project_invitation_project").on(table.projectId),
    index("project_invitation_email").on(table.email),
  ],
);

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

export const jwks = sqliteTable("jwks", {
  id: text("id").primaryKey(),
  publicKey: text("public_key").notNull(),
  privateKey: text("private_key").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp" }),
  alg: text("alg"),
  crv: text("crv"),
});

export const oauthClients = sqliteTable("oauth_client", {
  id: text("id").primaryKey(),
  clientId: text("client_id").notNull().unique(),
  clientSecret: text("client_secret"),
  clientDiscoveryId: text("client_discovery_id"),
  disabled: integer("disabled", { mode: "boolean" }).default(false),
  skipConsent: integer("skip_consent", { mode: "boolean" }),
  enableEndSession: integer("enable_end_session", { mode: "boolean" }),
  subjectType: text("subject_type"),
  scopes: text("scopes", { mode: "json" }).$type<Array<string>>(),
  clientCredentialsScopes: text("client_credentials_scopes", {
    mode: "json",
  }).$type<Array<string>>(),
  userId: text("user_id").references(() => users.id),
  createdAt: integer("created_at", { mode: "timestamp" }),
  updatedAt: integer("updated_at", { mode: "timestamp" }),
  name: text("name"),
  uri: text("uri"),
  icon: text("icon"),
  contacts: text("contacts", { mode: "json" }).$type<Array<string>>(),
  tos: text("tos"),
  policy: text("policy"),
  softwareId: text("software_id"),
  softwareVersion: text("software_version"),
  softwareStatement: text("software_statement"),
  redirectUris: text("redirect_uris", { mode: "json" })
    .notNull()
    .$type<Array<string>>(),
  postLogoutRedirectUris: text("post_logout_redirect_uris", {
    mode: "json",
  }).$type<Array<string>>(),
  backchannelLogoutUri: text("backchannel_logout_uri"),
  backchannelLogoutSessionRequired: integer(
    "backchannel_logout_session_required",
    { mode: "boolean" },
  ),
  tokenEndpointAuthMethod: text("token_endpoint_auth_method"),
  applicationType: text("application_type"),
  jwks: text("jwks"),
  jwksUri: text("jwks_uri"),
  grantTypes: text("grant_types", { mode: "json" }).$type<Array<string>>(),
  responseTypes: text("response_types", { mode: "json" }).$type<
    Array<string>
  >(),
  requirePKCE: integer("require_pkce", { mode: "boolean" }),
  dpopBoundAccessTokens: integer("dpop_bound_access_tokens", {
    mode: "boolean",
  }).default(false),
  referenceId: text("reference_id"),
  metadata: text("metadata", { mode: "json" }),
});

export const oauthAccessTokens = sqliteTable("oauth_access_token", {
  id: text("id").primaryKey(),
  token: text("token").notNull().unique(),
  clientId: text("client_id")
    .notNull()
    .references(() => oauthClients.clientId),
  // Better Auth deletes a session while tokens still name it, and only says in
  // the log when the database refuses: the session would then stay open.
  sessionId: text("session_id").references(() => sessions.id, {
    onDelete: "set null",
  }),
  userId: text("user_id").references(() => users.id),
  referenceId: text("reference_id"),
  authorizationCodeId: text("authorization_code_id"),
  resources: text("resources", { mode: "json" }).$type<Array<string>>(),
  requestedUserInfoClaims: text("requested_user_info_claims", {
    mode: "json",
  }).$type<Array<string>>(),
  refreshId: text("refresh_id"),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  revoked: integer("revoked", { mode: "timestamp" }),
  confirmation: text("confirmation", { mode: "json" }),
  scopes: text("scopes", { mode: "json" }).notNull().$type<Array<string>>(),
});

export const oauthRefreshTokens = sqliteTable("oauth_refresh_token", {
  id: text("id").primaryKey(),
  token: text("token").notNull().unique(),
  clientId: text("client_id")
    .notNull()
    .references(() => oauthClients.clientId),
  sessionId: text("session_id").references(() => sessions.id, {
    onDelete: "set null",
  }),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  referenceId: text("reference_id"),
  authorizationCodeId: text("authorization_code_id"),
  resources: text("resources", { mode: "json" }).$type<Array<string>>(),
  requestedUserInfoClaims: text("requested_user_info_claims", {
    mode: "json",
  }).$type<Array<string>>(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  revoked: integer("revoked", { mode: "timestamp" }),
  rotatedAt: integer("rotated_at", { mode: "timestamp" }),
  rotationReplayResponse: text("rotation_replay_response"),
  rotationReplayExpiresAt: integer("rotation_replay_expires_at", {
    mode: "timestamp",
  }),
  authTime: integer("auth_time", { mode: "timestamp" }),
  confirmation: text("confirmation", { mode: "json" }),
  scopes: text("scopes", { mode: "json" }).notNull().$type<Array<string>>(),
});

export const oauthConsents = sqliteTable("oauth_consent", {
  id: text("id").primaryKey(),
  clientId: text("client_id")
    .notNull()
    .references(() => oauthClients.clientId),
  userId: text("user_id").references(() => users.id),
  referenceId: text("reference_id"),
  resources: text("resources", { mode: "json" }).$type<Array<string>>(),
  requestedUserInfoClaims: text("requested_user_info_claims", {
    mode: "json",
  }).$type<Array<string>>(),
  scopes: text("scopes", { mode: "json" }).notNull().$type<Array<string>>(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const oauthClientAssertions = sqliteTable("oauth_client_assertion", {
  id: text("id").primaryKey(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
});

export const oauthResources = sqliteTable("oauth_resource", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull().unique(),
  name: text("name").notNull(),
  accessTokenTtl: integer("access_token_ttl"),
  refreshTokenTtl: integer("refresh_token_ttl"),
  signingAlgorithm: text("signing_algorithm"),
  signingKeyId: text("signing_key_id"),
  allowedScopes: text("allowed_scopes", { mode: "json" }).$type<
    Array<string>
  >(),
  customClaims: text("custom_claims", { mode: "json" }),
  dpopBoundAccessTokensRequired: integer("dpop_bound_access_tokens_required", {
    mode: "boolean",
  }).default(false),
  disabled: integer("disabled", { mode: "boolean" }).default(false),
  createdAt: integer("created_at", { mode: "timestamp" }),
  updatedAt: integer("updated_at", { mode: "timestamp" }),
  policyVersion: integer("policy_version").default(1),
  metadata: text("metadata", { mode: "json" }),
});

export const oauthClientResources = sqliteTable("oauth_client_resource", {
  id: text("id").primaryKey(),
  clientId: text("client_id")
    .notNull()
    .references(() => oauthClients.clientId),
  resourceId: text("resource_id")
    .notNull()
    .references(() => oauthResources.id),
  metadata: text("metadata", { mode: "json" }),
  createdAt: integer("created_at", { mode: "timestamp" }),
});

/** What the studio's apps told people. */
export const news = sqliteTable(
  "news",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** The app that told it. */
    clientId: text("client_id").notNull().$type<NewsApp>(),
    /** What it is about, for an app that tells it again. */
    topic: text("topic").notNull(),
    /** In every language. */
    words: text("words", { mode: "json" }).notNull().$type<NewsWords>(),
    path: text("path").notNull(),
    toldAt: integer("told_at", { mode: "timestamp" }).notNull(),
    readAt: integer("read_at", { mode: "timestamp" }),
  },
  (table) => [
    uniqueIndex("news_topic").on(table.userId, table.clientId, table.topic),
    index("news_told").on(table.userId, table.toldAt),
  ],
);

/** The apps that someone does not want to hear from. */
export const mutedApps = sqliteTable(
  "muted_app",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    clientId: text("client_id").notNull().$type<NewsApp>(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.clientId] })],
);

/**
 * Browsers that show news while no app is open, where someone turned that on.
 * They go with the session, so a device that is signed out is told nothing.
 */
export const pushDevices = sqliteTable(
  "push_device",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    sessionId: text("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    /** Where the browser's own push service takes messages for it. */
    endpointUrl: text("endpoint_url")
      .notNull()
      .unique("push_device_endpoint_url"),
    /** With `authSecret`, what only this browser can read a message with. */
    publicKey: text("public_key").notNull(),
    authSecret: text("auth_secret").notNull(),
    language: text("language", { enum: ["en", "fr", "ja"] }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    index("push_device_user").on(table.userId),
    index("push_device_session").on(table.sessionId),
  ],
);

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  accounts: many(accounts),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export const accountsRelations = relations(accounts, ({ one }) => ({
  user: one(users, {
    fields: [accounts.userId],
    references: [users.id],
  }),
}));

export interface Schema extends Record<string, unknown> {
  users: typeof users;
  sessions: typeof sessions;
  projects: typeof projects;
  projectMembers: typeof projectMembers;
  projectInvitations: typeof projectInvitations;
  userSettings: typeof userSettings;
  accounts: typeof accounts;
  verifications: typeof verifications;
  rateLimits: typeof rateLimits;
  jwks: typeof jwks;
  oauthClients: typeof oauthClients;
  oauthAccessTokens: typeof oauthAccessTokens;
  oauthRefreshTokens: typeof oauthRefreshTokens;
  oauthConsents: typeof oauthConsents;
  oauthClientAssertions: typeof oauthClientAssertions;
  oauthResources: typeof oauthResources;
  oauthClientResources: typeof oauthClientResources;
  news: typeof news;
  mutedApps: typeof mutedApps;
  usersRelations: typeof usersRelations;
  sessionsRelations: typeof sessionsRelations;
  accountsRelations: typeof accountsRelations;
}
