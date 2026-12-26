import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { MAX_WINDOW_DAYS } from "../lib/planner";
import { isDate } from "../lib/zone";

// eslint-disable-next-line unicorn/throw-new-error -- TaggedError factory returns the class to extend
export class ApiError extends Schema.TaggedError<ApiError>()("ApiError", {
  message: Schema.String,
}) {}

/** Nobody is signed in. */
// eslint-disable-next-line unicorn/throw-new-error -- TaggedError factory returns the class to extend
export class NotSignedIn extends Schema.TaggedError<NotSignedIn>()(
  "NotSignedIn",
  {},
) {}

/** No sortie has this link. */
// eslint-disable-next-line unicorn/throw-new-error -- TaggedError factory returns the class to extend
export class SortieNotFound extends Schema.TaggedError<SortieNotFound>()(
  "SortieNotFound",
  {},
) {}

/** Only for those who take part, or for who runs the sortie. */
// eslint-disable-next-line unicorn/throw-new-error -- TaggedError factory returns the class to extend
export class NotAllowed extends Schema.TaggedError<NotAllowed>()(
  "NotAllowed",
  {},
) {}

/** A date that has passed, or outside the days that were asked for. */
// eslint-disable-next-line unicorn/throw-new-error -- TaggedError factory returns the class to extend
export class NotOffered extends Schema.TaggedError<NotOffered>()(
  "NotOffered",
  {},
) {}

export const Kind = Schema.Literals(["shoot", "outing"]);
export const Role = Schema.Literals(["photographer", "cosplayer", "assistant"]);
export const Status = Schema.Literals([
  "requested",
  "accepted",
  "scheduled",
  "completed",
  "delivered",
]);
export const Locale = Schema.Literals(["en", "fr", "ja"]);

export const SessionUser = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  email: Schema.String,
  image: Schema.NullOr(Schema.String),
});
export type SessionUserType = (typeof SessionUser)["Type"];

export const Sortie = Schema.Struct({
  id: Schema.Number,
  kind: Kind,
  title: Schema.String,
  description: Schema.String,
  status: Status,
  photographerId: Schema.String,
  clientId: Schema.String,
  characterName: Schema.String,
  shootingDate: Schema.NullOr(Schema.String),
  timezone: Schema.String,
  shareToken: Schema.String,
  windowStart: Schema.NullOr(Schema.String),
  durationMinutes: Schema.Number,
  invitees: Schema.String,
  locationName: Schema.String,
  locationQuery: Schema.String,
  locationLat: Schema.NullOr(Schema.Number),
  locationLng: Schema.NullOr(Schema.Number),
  deliveryReadyAt: Schema.NullOr(Schema.Date),
  createdAt: Schema.Date,
  updatedAt: Schema.Date,
});
export type SortieType = (typeof Sortie)["Type"];

export const PhotoItem = Schema.Struct({
  id: Schema.Number,
  contentType: Schema.String,
  size: Schema.Number,
  createdAt: Schema.Date,
});
export const SharedPhotoItem = Schema.Struct({
  id: Schema.Number,
  contentType: Schema.String,
  size: Schema.Number,
});

export const Attendee = Schema.Struct({
  id: Schema.Number,
  name: Schema.String,
});
export const CharacterRef = Schema.Struct({
  id: Schema.Number,
  name: Schema.String,
  series: Schema.NullOr(Schema.String),
});
export type CharacterRefType = (typeof CharacterRef)["Type"];
export const CastMember = Schema.Struct({
  id: Schema.Number,
  role: Role,
  name: Schema.String,
});
export type CastMemberType = (typeof CastMember)["Type"];
export const InviteLink = Schema.Struct({
  id: Schema.Number,
  sortieId: Schema.Number,
  token: Schema.String,
  role: Role,
  label: Schema.String,
  expiresAt: Schema.NullOr(Schema.Date),
  revokedAt: Schema.NullOr(Schema.Date),
  createdBy: Schema.String,
  createdAt: Schema.Date,
});
export type InviteLinkType = (typeof InviteLink)["Type"];

export const SortieDetail = Schema.Struct({
  ...Sortie.fields,
  /** Uploads photos and moves the shoot forward. */
  isPhotographer: Schema.Boolean,
  isOwner: Schema.Boolean,
  photos: Schema.Array(PhotoItem),
  attendees: Schema.Array(Attendee),
  characters: Schema.Array(CharacterRef),
  cast: Schema.Array(CastMember),
  invites: Schema.Array(InviteLink),
});
export type SortieDetailType = (typeof SortieDetail)["Type"];

export const Invitee = Schema.Struct({
  name: Schema.String,
  email: Schema.String,
});

/** The public recap. Anyone with the link can read it, so it has no emails. */
export const SharedSortie = Schema.Struct({
  id: Schema.Number,
  kind: Kind,
  title: Schema.String,
  description: Schema.String,
  status: Status,
  characterName: Schema.String,
  shootingDate: Schema.NullOr(Schema.String),
  timezone: Schema.String,
  locationName: Schema.String,
  locationQuery: Schema.String,
  locationLat: Schema.NullOr(Schema.Number),
  locationLng: Schema.NullOr(Schema.Number),
  shareToken: Schema.String,
  windowStart: Schema.NullOr(Schema.String),
  durationMinutes: Schema.Number,
  attendees: Schema.Array(Schema.String),
  characters: Schema.Array(CharacterRef),
  cast: Schema.Array(CastMember),
  photographerName: Schema.String,
  clientName: Schema.String,
  photos: Schema.Array(SharedPhotoItem),
});
export type SharedSortieType = (typeof SharedSortie)["Type"];

export const ProfileLink = Schema.Struct({
  label: Schema.String,
  url: Schema.String,
});

export const PublicProfile = Schema.Struct({
  name: Schema.String,
  image: Schema.NullOr(Schema.String),
  slug: Schema.String,
  headline: Schema.String,
  bio: Schema.String,
  location: Schema.String,
  instagram: Schema.String,
  links: Schema.Array(ProfileLink),
  acceptRequests: Schema.Boolean,
  plans: Schema.Array(
    Schema.Struct({
      id: Schema.Number,
      title: Schema.String,
      characterName: Schema.String,
      shootingDate: Schema.NullOr(Schema.String),
      timezone: Schema.String,
      locationName: Schema.String,
      status: Schema.String,
    }),
  ),
  past: Schema.Array(
    Schema.Struct({
      id: Schema.Number,
      title: Schema.String,
      characterName: Schema.String,
      shootingDate: Schema.NullOr(Schema.String),
      locationName: Schema.String,
      photoCount: Schema.Number,
    }),
  ),
});
export type PublicProfileType = (typeof PublicProfile)["Type"];

export const MyProfile = Schema.Struct({
  slug: Schema.String,
  headline: Schema.String,
  bio: Schema.String,
  location: Schema.String,
  instagram: Schema.String,
  links: Schema.Array(ProfileLink),
  acceptRequests: Schema.Boolean,
  name: Schema.String,
});
export type MyProfileType = (typeof MyProfile)["Type"];

export const NotificationItem = Schema.Struct({
  id: Schema.Number,
  userId: Schema.String,
  type: Schema.String,
  title: Schema.String,
  message: Schema.String,
  relatedId: Schema.NullOr(Schema.Number),
  relatedType: Schema.NullOr(Schema.String),
  isRead: Schema.NullOr(Schema.Boolean),
  createdAt: Schema.Date,
});
export type NotificationItemType = (typeof NotificationItem)["Type"];

export const UserPreferencesRow = Schema.Struct({
  userId: Schema.String,
  locale: Schema.NullOr(Locale),
  updatedAt: Schema.Date,
});
export type UserPreferencesRowType = (typeof UserPreferencesRow)["Type"];

export const Ok = Schema.Struct({ ok: Schema.Literal(true) });

const Interval = Schema.Struct({
  startsAt: Schema.Number,
  endsAt: Schema.Number,
});

export const PlanPerson = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  isMe: Schema.Boolean,
  /** Only "read" says when someone is free. */
  calendar: Schema.Literals(["read", "waiting", "failed", "unshared"]),
  busy: Schema.Array(Interval),
  clashes: Schema.Array(Interval),
});
export type PlanPersonType = (typeof PlanPerson)["Type"];

/** Finding a date. `people` and `guests` are empty for a visitor. */
export const Plan = Schema.Struct({
  viewer: Schema.Literals(["visitor", "member", "owner"]),
  windowStart: Schema.NullOr(Schema.String),
  windowDays: Schema.Number,
  durationMinutes: Schema.Number,
  timezone: Schema.String,
  shootingDate: Schema.NullOr(Schema.String),
  canWriteEvent: Schema.Boolean,
  eventLink: Schema.NullOr(Schema.String),
  people: Schema.Array(PlanPerson),
  guests: Schema.Array(Invitee),
});
export type PlanType = (typeof Plan)["Type"];

const DayText = Schema.String.check(
  Schema.makeFilter((text) => isDate(text) || "Expected a date"),
);

/** The days to look for a date in, and how long the sortie lasts. */
export const Window = Schema.Struct({
  windowStart: DayText,
  windowDays: Schema.Int.check(
    Schema.isBetween({ minimum: 1, maximum: MAX_WINDOW_DAYS }),
  ),
  durationMinutes: Schema.Int.check(
    Schema.isBetween({ minimum: 30, maximum: 15 * 60 }),
  ),
});

export const CreateSortieInput = Schema.Struct({
  kind: Kind,
  window: Schema.optional(Window),
  title: Schema.String,
  description: Schema.String,
  photographerEmail: Schema.optional(Schema.String),
  characterName: Schema.String,
  characters: Schema.Array(
    Schema.Struct({ name: Schema.String, series: Schema.String }),
  ),
  cast: Schema.Array(Schema.Struct({ role: Role, name: Schema.String })),
  shootingDate: Schema.optional(Schema.String),
  locationName: Schema.String,
  locationQuery: Schema.String,
  locationLat: Schema.optional(Schema.Number),
  locationLng: Schema.optional(Schema.Number),
  timezone: Schema.String,
  invitees: Schema.Array(Invitee),
});
export type CreateSortieInputType = (typeof CreateSortieInput)["Type"];

export const group = RpcGroup.make(
  Rpc.make("getSession", {
    success: Schema.NullOr(SessionUser),
    error: ApiError,
  }),
  Rpc.make("listSorties", {
    success: Schema.Array(Sortie),
    error: ApiError,
  }),
  Rpc.make("getSortie", {
    payload: Schema.Struct({ id: Schema.String }),
    success: SortieDetail,
    error: ApiError,
  }),
  Rpc.make("createSortie", {
    payload: CreateSortieInput,
    success: Sortie,
    error: ApiError,
  }),
  Rpc.make("getSharedSortie", {
    payload: Schema.Struct({ token: Schema.String }),
    success: Schema.NullOr(SharedSortie),
    error: ApiError,
  }),
  Rpc.make("getPublicProfile", {
    payload: Schema.Struct({ slug: Schema.String }),
    success: Schema.NullOr(PublicProfile),
    error: ApiError,
  }),
  Rpc.make("saveMyProfile", {
    payload: Schema.Struct({
      slug: Schema.String,
      headline: Schema.String,
      bio: Schema.String,
      location: Schema.String,
      instagram: Schema.String,
      links: Schema.Array(ProfileLink),
      acceptRequests: Schema.Boolean,
    }),
    success: Schema.Struct({ slug: Schema.String }),
    error: ApiError,
  }),
  Rpc.make("getMyProfile", {
    success: MyProfile,
    error: ApiError,
  }),
  Rpc.make("joinSharedSortie", {
    payload: Schema.Struct({ token: Schema.String }),
    success: Schema.Struct({ name: Schema.String }),
    error: ApiError,
  }),
  Rpc.make("getPlan", {
    payload: Schema.Struct({ token: Schema.String }),
    success: Plan,
    error: SortieNotFound,
  }),
  Rpc.make("refreshPlan", {
    payload: Schema.Struct({ token: Schema.String, force: Schema.Boolean }),
    error: Schema.Union([NotSignedIn, SortieNotFound, NotAllowed]),
  }),
  Rpc.make("setWindow", {
    payload: Schema.Struct({ token: Schema.String, ...Window.fields }),
    error: Schema.Union([NotSignedIn, SortieNotFound, NotAllowed]),
  }),
  Rpc.make("chooseDate", {
    payload: Schema.Struct({
      token: Schema.String,
      startsAt: Schema.Number,
      writeEvent: Schema.Boolean,
    }),
    success: Schema.Struct({
      event: Schema.Literals(["none", "written", "failed"]),
      /** An event from an earlier choice is still in the calendar. */
      leftEvent: Schema.Boolean,
    }),
    error: Schema.Union([NotSignedIn, SortieNotFound, NotAllowed, NotOffered]),
  }),
  Rpc.make("leaveSortie", {
    payload: Schema.Struct({ token: Schema.String }),
    error: Schema.Union([NotSignedIn, SortieNotFound, NotAllowed]),
  }),
  Rpc.make("searchCharacters", {
    payload: Schema.Struct({ query: Schema.String }),
    success: Schema.Array(CharacterRef),
    error: ApiError,
  }),
  Rpc.make("createInvite", {
    payload: Schema.Struct({
      sortieId: Schema.Number,
      role: Role,
      label: Schema.optional(Schema.String),
      days: Schema.optional(Schema.Number),
    }),
    success: InviteLink,
    error: ApiError,
  }),
  Rpc.make("revokeInvite", {
    payload: Schema.Struct({
      sortieId: Schema.Number,
      inviteId: Schema.Number,
    }),
    success: Ok,
    error: ApiError,
  }),
  Rpc.make("joinByInvite", {
    payload: Schema.Struct({
      shareToken: Schema.String,
      inviteToken: Schema.String,
    }),
    success: Schema.Struct({ role: Role, name: Schema.String }),
    error: ApiError,
  }),
  Rpc.make("changeSortieStatus", {
    payload: Schema.Struct({ id: Schema.Number, status: Status }),
    success: Sortie,
    error: ApiError,
  }),
  Rpc.make("getUserPreferences", {
    success: Schema.NullOr(UserPreferencesRow),
    error: ApiError,
  }),
  Rpc.make("setUserPreferences", {
    payload: Schema.Struct({ locale: Locale }),
    success: Schema.Struct({ locale: Locale }),
    error: ApiError,
  }),
  Rpc.make("listNotifications", {
    success: Schema.Array(NotificationItem),
    error: ApiError,
  }),
  Rpc.make("markNotificationRead", {
    payload: Schema.Struct({ id: Schema.Number }),
    success: Ok,
    error: ApiError,
  }),
  Rpc.make("getFlags", {
    success: Schema.Record(Schema.String, Schema.Boolean),
    error: ApiError,
  }),
);
