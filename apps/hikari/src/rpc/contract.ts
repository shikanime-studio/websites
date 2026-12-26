import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";

// eslint-disable-next-line unicorn/throw-new-error -- TaggedError factory returns the class to extend
export class ApiError extends Schema.TaggedError<ApiError>()("ApiError", {
  message: Schema.String,
}) {}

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

export const Commission = Schema.Struct({
  id: Schema.Number,
  title: Schema.String,
  description: Schema.String,
  status: Status,
  photographerId: Schema.String,
  clientId: Schema.String,
  characterName: Schema.String,
  shootingDate: Schema.NullOr(Schema.String),
  timezone: Schema.String,
  shareToken: Schema.String,
  invitees: Schema.String,
  locationName: Schema.String,
  locationQuery: Schema.String,
  locationLat: Schema.NullOr(Schema.Number),
  locationLng: Schema.NullOr(Schema.Number),
  deliveryReadyAt: Schema.NullOr(Schema.Date),
  createdAt: Schema.Date,
  updatedAt: Schema.Date,
});
export type CommissionType = (typeof Commission)["Type"];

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
  email: Schema.String,
});
/** Someone on the crew, for whoever has the link: no address. */
export const SharedAttendee = Schema.Struct({
  id: Schema.Number,
  userId: Schema.String,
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
  commissionId: Schema.Number,
  token: Schema.String,
  role: Role,
  label: Schema.String,
  expiresAt: Schema.NullOr(Schema.Date),
  revokedAt: Schema.NullOr(Schema.Date),
  createdBy: Schema.String,
  createdAt: Schema.Date,
});
export type InviteLinkType = (typeof InviteLink)["Type"];

export const CommissionDetail = Schema.Struct({
  ...Commission.fields,
  photos: Schema.Array(PhotoItem),
  attendees: Schema.Array(Attendee),
  characters: Schema.Array(CharacterRef),
  cast: Schema.Array(CastMember),
  invites: Schema.Array(InviteLink),
});
export type CommissionDetailType = (typeof CommissionDetail)["Type"];

export const Invitee = Schema.Struct({
  name: Schema.String,
  email: Schema.String,
});

export const SharedCommission = Schema.Struct({
  id: Schema.Number,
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
  attendees: Schema.Array(SharedAttendee),
  characters: Schema.Array(CharacterRef),
  cast: Schema.Array(CastMember),
  photographerName: Schema.String,
  clientName: Schema.String,
  photos: Schema.Array(SharedPhotoItem),
});
export type SharedCommissionType = (typeof SharedCommission)["Type"];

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

export const CreateCommissionInput = Schema.Struct({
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
export type CreateCommissionInputType = (typeof CreateCommissionInput)["Type"];

export const group = RpcGroup.make(
  Rpc.make("getSession", {
    success: Schema.NullOr(SessionUser),
    error: ApiError,
  }),
  Rpc.make("listCommissions", {
    success: Schema.Array(Commission),
    error: ApiError,
  }),
  Rpc.make("getCommission", {
    payload: Schema.Struct({ id: Schema.String }),
    success: CommissionDetail,
    error: ApiError,
  }),
  Rpc.make("createCommission", {
    payload: CreateCommissionInput,
    success: Commission,
    error: ApiError,
  }),
  Rpc.make("getSharedCommission", {
    payload: Schema.Struct({ token: Schema.String }),
    success: Schema.NullOr(SharedCommission),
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
  Rpc.make("joinSharedCommission", {
    payload: Schema.Struct({ token: Schema.String }),
    success: Schema.Struct({ name: Schema.String, email: Schema.String }),
    error: ApiError,
  }),
  Rpc.make("searchCharacters", {
    payload: Schema.Struct({ query: Schema.String }),
    success: Schema.Array(CharacterRef),
    error: ApiError,
  }),
  Rpc.make("createInvite", {
    payload: Schema.Struct({
      commissionId: Schema.Number,
      role: Role,
      label: Schema.optional(Schema.String),
      days: Schema.optional(Schema.Number),
    }),
    success: InviteLink,
    error: ApiError,
  }),
  Rpc.make("revokeInvite", {
    payload: Schema.Struct({
      commissionId: Schema.Number,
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
  Rpc.make("changeCommissionStatus", {
    payload: Schema.Struct({ id: Schema.Number, status: Status }),
    success: Commission,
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
