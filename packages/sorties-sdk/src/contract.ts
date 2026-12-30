import {
  FoundPersonSchema,
  NameSearch,
  NobodyFound,
} from "@shikanime-studio/accounts-sdk/people";
import { ProjectId } from "@shikanime-studio/fade-sdk/project";
import { SignedIn, Visited } from "@shikanime-studio/sdk/session";
import {
  SubjectAppSchema,
  SubjectCardSchema,
  SubjectKey,
  SubjectSchema,
} from "@shikanime-studio/sdk/subjects";
import { Coordinates, Day } from "@shikanime-studio/std";
import { NewTransfer } from "@shikanime-studio/transfert-sdk/transfer";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";

/** What the server can find wrong with what someone filled in. */
export const Field = Schema.Literals([
  "email",
  "guests",
  "handle",
  "links",
  "names",
  "notes",
  "title",
  // Too long, mostly.
  "other",
]);

/** Something that was filled in cannot be taken as it is. */
export class Unfit extends Schema.TaggedError<Unfit>()("Unfit", {
  field: Field,
}) {}

/** Nobody has the page, or the address, that a request was for. */
export class NoPhotographer extends Schema.TaggedError<NoPhotographer>()(
  "NoPhotographer",
  { asked: Schema.Literals(["handle", "email"]) },
) {}

/** This photographer takes no requests at the moment. */
export class NotTakingRequests extends Schema.TaggedError<NotTakingRequests>()(
  "NotTakingRequests",
  {},
) {}

/** The invitation has ended, was taken back, or is for another sortie. */
export class InviteOver extends Schema.TaggedError<InviteOver>()(
  "InviteOver",
  {},
) {}

/** Who asked and who answers saw the sortie at a different point. */
export class AlreadyAnswered extends Schema.TaggedError<AlreadyAnswered>()(
  "AlreadyAnswered",
  {},
) {}

/** The app with what a sortie is about did not answer, or not with a card. */
export class SubjectAway extends Schema.TaggedError<SubjectAway>()(
  "SubjectAway",
  { app: SubjectAppSchema },
) {}

/** No sortie has this link. */
export class SortieNotFound extends Schema.TaggedError<SortieNotFound>()(
  "SortieNotFound",
  {},
) {}

/** Only for those who take part, or for who runs the sortie. */
export class NotAllowed extends Schema.TaggedError<NotAllowed>()(
  "NotAllowed",
  {},
) {}

/** A date that has passed or is years away, or of days nobody asked about. */
export class NotOffered extends Schema.TaggedError<NotOffered>()(
  "NotOffered",
  {},
) {}

/** Nobody allowed Sorties to do this in another app, or it was taken back. */
export class NotConnected extends Schema.TaggedError<NotConnected>()(
  "NotConnected",
  {},
) {}

/** The live transfers of this person hold as much as they can. */
export class TransfertFull extends Schema.TaggedError<TransfertFull>()(
  "TransfertFull",
  {},
) {}

/** Those of everyone together do, so removing some may not help. */
export class StudioFull extends Schema.TaggedError<StudioFull>()(
  "StudioFull",
  {},
) {}

/** Transfert did not answer, or not in a way that makes sense. */
export class TransfertAway extends Schema.TaggedError<TransfertAway>()(
  "TransfertAway",
  { cause: Schema.Defect() },
) {}

/** Fade did not answer, or not in a way that makes sense. */
export class FadeAway extends Schema.TaggedError<FadeAway>()("FadeAway", {
  cause: Schema.Defect(),
}) {}

/** This person is in as many projects of Fade as they can be. */
export class FadeFull extends Schema.TaggedError<FadeFull>()("FadeFull", {}) {}

export const Kind = Schema.Literals(["shoot", "outing"]);
export const Role = Schema.Literals(["photographer", "cosplayer", "assistant"]);
export const Status = Schema.Literals([
  "requested",
  "accepted",
  "scheduled",
  "completed",
  "delivered",
]);

export const Guest = Schema.Struct({
  name: Schema.String,
  email: Schema.String,
});

export const Sortie = Schema.Struct({
  id: Schema.String,
  kind: Kind,
  title: Schema.String,
  description: Schema.NullOr(Schema.String),
  status: Status,
  ledBy: Schema.String,
  requestedBy: Schema.String,
  characterNames: Schema.NullOr(Schema.String),
  startsLocal: Schema.NullOr(Schema.String),
  timezone: Schema.String,
  shareToken: Schema.String,
  windowStartsOn: Schema.NullOr(Schema.String),
  durationMinutes: Schema.Number,
  guests: Schema.Array(Guest),
  locationName: Schema.NullOr(Schema.String),
  locationAddress: Schema.NullOr(Schema.String),
  locationLat: Schema.NullOr(Schema.Number),
  locationLng: Schema.NullOr(Schema.Number),
  deliveryReadyAt: Schema.NullOr(Schema.Date),
  createdAt: Schema.Date,
  updatedAt: Schema.Date,
});
export type SortieType = (typeof Sortie)["Type"];

export const PhotoItem = Schema.Struct({
  id: Schema.String,
  contentType: Schema.String,
  size: Schema.Number,
  createdAt: Schema.Date,
});
export const SharedPhotoItem = Schema.Struct({
  id: Schema.String,
  contentType: Schema.String,
  size: Schema.Number,
});

export const CharacterRef = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  series: Schema.NullOr(Schema.String),
});
export type CharacterRefType = (typeof CharacterRef)["Type"];
export const CastMember = Schema.Struct({
  id: Schema.String,
  role: Role,
  name: Schema.String,
});
export type CastMemberType = (typeof CastMember)["Type"];
export const InviteLink = Schema.Struct({
  id: Schema.String,
  sortieId: Schema.String,
  token: Schema.String,
  role: Role,
  label: Schema.NullOr(Schema.String),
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
  /** The names of who joined by the link. */
  subjects: Schema.Array(SubjectSchema),
  attendees: Schema.Array(Schema.String),
  characters: Schema.Array(CharacterRef),
  /** Whoever joined with an account is there by their own choice. */
  cast: Schema.Array(
    Schema.Struct({ ...CastMember.fields, hasAccount: Schema.Boolean }),
  ),
  invites: Schema.Array(InviteLink),
});
export type SortieDetailType = (typeof SortieDetail)["Type"];

/** Someone whom who asks can invite again, by the address that they gave. */
export const KnownPerson = Schema.Struct({
  ...Guest.fields,
  hasAccount: Schema.Boolean,
});

/** Someone who agreed, in Accounts, to be found by their name. */
export const StudioPerson = Schema.Struct({
  ...FoundPersonSchema.fields,
  /** Only of someone whom who asks can invite again anyway. */
  email: Schema.NullOr(Schema.String),
});

/** The public recap. Anyone with the link can read it, so it has no emails. */
export const SharedSortie = Schema.Struct({
  id: Schema.String,
  kind: Kind,
  title: Schema.String,
  description: Schema.NullOr(Schema.String),
  status: Status,
  characterNames: Schema.NullOr(Schema.String),
  startsLocal: Schema.NullOr(Schema.String),
  timezone: Schema.String,
  locationName: Schema.NullOr(Schema.String),
  locationAddress: Schema.NullOr(Schema.String),
  locationLat: Schema.NullOr(Schema.Number),
  locationLng: Schema.NullOr(Schema.Number),
  shareToken: Schema.String,
  subjects: Schema.Array(SubjectSchema),
  windowStartsOn: Schema.NullOr(Schema.String),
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
  handle: Schema.String,
  headline: Schema.NullOr(Schema.String),
  bio: Schema.NullOr(Schema.String),
  location: Schema.NullOr(Schema.String),
  instagram: Schema.NullOr(Schema.String),
  links: Schema.Array(ProfileLink),
  acceptRequests: Schema.Boolean,
  plans: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      title: Schema.String,
      characterNames: Schema.NullOr(Schema.String),
      startsLocal: Schema.NullOr(Schema.String),
      timezone: Schema.String,
      locationName: Schema.NullOr(Schema.String),
      status: Schema.String,
    }),
  ),
  past: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      title: Schema.String,
      characterNames: Schema.NullOr(Schema.String),
      startsLocal: Schema.NullOr(Schema.String),
      locationName: Schema.NullOr(Schema.String),
      photoCount: Schema.Number,
    }),
  ),
});
export type PublicProfileType = (typeof PublicProfile)["Type"];

export const MyProfile = Schema.Struct({
  /** The one in Accounts, or null until they choose one there. */
  handle: Schema.NullOr(Schema.String),
  headline: Schema.String,
  bio: Schema.String,
  location: Schema.String,
  instagram: Schema.String,
  links: Schema.Array(ProfileLink),
  acceptRequests: Schema.Boolean,
  name: Schema.String,
});
export type MyProfileType = (typeof MyProfile)["Type"];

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

/** Why someone's own calendar could not be read, by what helps against it. */
export const CalendarTrouble = Schema.Literals([
  // Google ended the permission, or it was taken back: connect again.
  "expired",
  // The calendar was left out when Google asked: connect again, and tick it.
  "refused",
  // This Google account has no calendar: connect another one.
  "absent",
  // Google does not let the studio in: nothing that a person can do.
  "closed",
  // No answer, or not one that can be read: try again.
  "unreachable",
]);
export type CalendarTroubleType = (typeof CalendarTrouble)["Type"];

/** Finding a date. `people` and `guests` are empty for a visitor. */
export const Plan = Schema.Struct({
  viewer: Schema.Literals(["visitor", "member", "owner"]),
  windowStartsOn: Schema.NullOr(Schema.String),
  windowDays: Schema.Number,
  durationMinutes: Schema.Number,
  timezone: Schema.String,
  startsLocal: Schema.NullOr(Schema.String),
  canWriteEvent: Schema.Boolean,
  googleEventUrl: Schema.NullOr(Schema.String),
  people: Schema.Array(PlanPerson),
  guests: Schema.Array(Guest),
});
export type PlanType = (typeof Plan)["Type"];

/** Files of a sortie, all behind one link of Transfert. */
export const Delivery = Schema.Struct({
  id: Schema.String,
  /** Its name in Transfert. */
  transfer: Schema.String,
  fileCount: Schema.Number,
  size: Schema.Number,
  sender: Schema.String,
  isMine: Schema.Boolean,
  /** Only its sender ever sees one that is not. */
  isReady: Schema.Boolean,
  /** Transfert no longer has the files. */
  isExpired: Schema.Boolean,
  expiresAt: Schema.Date,
  url: Schema.String,
});
export type DeliveryType = (typeof Delivery)["Type"];

/** Whether someone can make the project of a sortie, or has to allow it first. */
export const Making = Schema.Literals(["ready", "unconnected", "none"]);
export type MakingType = (typeof Making)["Type"];

export const Deliveries = Schema.Struct({
  canSend: Schema.Boolean,
  isConnected: Schema.Boolean,
  deliveries: Schema.Array(Delivery),
  /** The project in Fade with its photos, for who is in it. */
  project: Schema.NullOr(ProjectId),
  making: Making,
});

/** Finished photos that were sent from the project, behind one link. */
export const Release = Schema.Struct({
  /** Of the transfer. */
  id: Schema.String,
  number: Schema.Number,
  name: Schema.NullOr(Schema.String),
  photos: Schema.Number,
  sender: Schema.String,
  expiresAt: Schema.Date,
  url: Schema.String,
});
export type ReleaseType = (typeof Release)["Type"];

/** Accounts did not answer, or not in a way that makes sense. */
export class AccountsAway extends Schema.TaggedError<AccountsAway>()(
  "AccountsAway",
  { cause: Schema.Defect() },
) {}

/** The most days that a date is looked for in. */
export const MAX_WINDOW_DAYS = 28;

/** The days to look for a date in, and how long the sortie lasts. */
export const Window = Schema.Struct({
  windowStartsOn: Day.Text,
  windowDays: Schema.Int.check(
    Schema.isBetween({ minimum: 1, maximum: MAX_WINDOW_DAYS }),
  ),
  durationMinutes: Schema.Int.check(
    Schema.isBetween({ minimum: 30, maximum: 15 * 60 }),
  ),
});

/** Where a sortie is. Without a name, it has no place yet. */
export const Place = Schema.Struct({
  locationName: Schema.String.check(Schema.isMaxLength(500)),
  locationAddress: Schema.String.check(Schema.isMaxLength(500)),
  locationLat: Schema.optional(Coordinates.Latitude),
  locationLng: Schema.optional(Coordinates.Longitude),
});

/** More than anyone goes for at once. */
const MostSubjects = 5;

export const CreateSortieInput = Schema.Struct({
  /**
   * The end of its link, which is made on the device: a sortie that is sent
   * twice is still one.
   */
  shareToken: Schema.optional(Schema.String),
  kind: Kind,
  window: Schema.optional(Window),
  title: Schema.String,
  description: Schema.String,
  photographerEmail: Schema.optional(Schema.String),
  /** The end of the address of their page. It goes before an email. */
  photographerHandle: Schema.optional(Schema.String),
  startsLocal: Schema.optional(Schema.String),
  locationName: Schema.String,
  locationAddress: Schema.String,
  locationLat: Schema.optional(Schema.Number),
  locationLng: Schema.optional(Schema.Number),
  timezone: Schema.String,
  guests: Schema.Array(Guest),
  /** What it is about, in other apps. */
  subjects: Schema.optional(
    Schema.Array(SubjectSchema).check(Schema.isMaxLength(MostSubjects)),
  ),
});
export type CreateSortieInputType = (typeof CreateSortieInput)["Type"];

/** What is photographed, and who is named for it: once the shoot exists. */
export const ShootInput = Schema.Struct({
  sortieId: Schema.String,
  characters: Schema.Array(
    Schema.Struct({ name: Schema.String, series: Schema.String }),
  ),
  cast: Schema.Array(Schema.Struct({ role: Role, name: Schema.String })),
});

export const SaveProfileInput = Schema.Struct({
  headline: Schema.String,
  bio: Schema.String,
  location: Schema.String,
  instagram: Schema.String,
  links: Schema.Array(ProfileLink),
  acceptRequests: Schema.Boolean,
});

export const StatusInput = Schema.Struct({ id: Schema.String, status: Status });

/** The end of a sortie's link. */
export const TokenInput = Schema.Struct({ token: Schema.String });

export const WindowInput = Schema.Struct({
  token: Schema.String,
  ...Window.fields,
});

export const Flags = Schema.Record(Schema.String, Schema.Boolean);

/** What will be sent, as Transfert takes it. */
const DeliveryFiles = NewTransfer.fields.files;

/** What only who is signed in may ask. */
const mine = RpcGroup.make(
  Rpc.make("listSorties", {
    success: Schema.Array(Sortie),
  }),
  Rpc.make("getSortie", {
    payload: Schema.Struct({ id: Schema.String }),
    success: SortieDetail,
    error: SortieNotFound,
  }),
  Rpc.make("createSortie", {
    payload: CreateSortieInput,
    success: Sortie,
    error: Schema.Union([Unfit, NoPhotographer, NotTakingRequests]),
  }),
  Rpc.make("saveMyProfile", {
    payload: SaveProfileInput,
    success: Schema.Void,
    error: Unfit,
  }),
  Rpc.make("getMyProfile", {
    success: MyProfile,
  }),
  Rpc.make("joinSharedSortie", {
    payload: TokenInput,
    success: Schema.Struct({ name: Schema.String }),
    error: SortieNotFound,
  }),
  Rpc.make("refreshPlan", {
    payload: Schema.Struct({ token: Schema.String, force: Schema.Boolean }),
    /** Only about the calendar of who asks. */
    success: Schema.Struct({ trouble: Schema.NullOr(CalendarTrouble) }),
    error: Schema.Union([SortieNotFound, NotAllowed]),
  }),
  Rpc.make("setWindow", {
    payload: WindowInput,
    error: Schema.Union([SortieNotFound, NotAllowed]),
  }),
  Rpc.make("setPlace", {
    payload: Schema.Struct({ token: Schema.String, ...Place.fields }),
    error: Schema.Union([SortieNotFound, NotAllowed]),
  }),
  Rpc.make("setNotes", {
    payload: Schema.Struct({ token: Schema.String, notes: Schema.String }),
    error: Schema.Union([SortieNotFound, NotAllowed, Unfit]),
  }),
  Rpc.make("setGuests", {
    payload: Schema.Struct({
      token: Schema.String,
      guests: Schema.Array(Guest),
    }),
    error: Schema.Union([SortieNotFound, NotAllowed, Unfit]),
  }),
  Rpc.make("setShoot", {
    payload: ShootInput,
    error: Schema.Union([SortieNotFound, Unfit]),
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
    error: Schema.Union([SortieNotFound, NotAllowed, NotOffered]),
  }),
  Rpc.make("leaveSortie", {
    payload: TokenInput,
    error: Schema.Union([SortieNotFound, NotAllowed]),
  }),
  Rpc.make("listDeliveries", {
    payload: Schema.Struct({ token: Schema.String }),
    success: Deliveries,
    error: Schema.Union([SortieNotFound, NotAllowed]),
  }),
  /** Makes room for the files, which `uploadDeliveryFile` then sends. */
  Rpc.make("startDelivery", {
    payload: Schema.Struct({ token: Schema.String, files: DeliveryFiles }),
    success: Schema.Struct({ id: Schema.String }),
    error: Schema.Union([
      SortieNotFound,
      NotAllowed,
      NotConnected,
      TransfertFull,
      StudioFull,
      TransfertAway,
    ]),
  }),
  /** Shows the files to the people on the sortie, and tells them. */
  Rpc.make("finishDelivery", {
    payload: Schema.Struct({ id: Schema.String }),
    error: NotAllowed,
  }),
  Rpc.make("removeDelivery", {
    payload: Schema.Struct({ id: Schema.String }),
    error: Schema.Union([NotAllowed, NotConnected, TransfertAway]),
  }),
  /** Makes the project in Fade for files that were sent, if there is none. */
  Rpc.make("makeProject", {
    payload: Schema.Struct({ delivery: Schema.String }),
    success: Schema.Struct({ project: ProjectId }),
    error: Schema.Union([NotAllowed, NotConnected, FadeFull, FadeAway]),
  }),
  /** The latest first. */
  Rpc.make("listReleases", {
    payload: TokenInput,
    success: Schema.Array(Release),
    error: Schema.Union([SortieNotFound, NotAllowed, FadeAway]),
  }),
  Rpc.make("listKnownPeople", { success: Schema.Array(KnownPerson) }),
  Rpc.make("findPeople", {
    payload: Schema.Struct({ name: NameSearch }),
    success: Schema.Array(StudioPerson),
    error: Schema.Union([NotConnected, AccountsAway]),
  }),
  /** The address of someone who was found, once they are picked. */
  Rpc.make("invitePerson", {
    payload: Schema.Struct({ person: FoundPersonSchema.fields.id }),
    success: Guest,
    error: Schema.Union([NotConnected, AccountsAway, NobodyFound]),
  }),
  Rpc.make("searchCharacters", {
    payload: Schema.Struct({ query: Schema.String }),
    success: Schema.Array(CharacterRef),
  }),
  Rpc.make("createInvite", {
    payload: Schema.Struct({
      sortieId: Schema.String,
      role: Role,
      label: Schema.optional(Schema.String),
      days: Schema.optional(Schema.Number),
    }),
    success: InviteLink,
    error: Schema.Union([SortieNotFound, Unfit]),
  }),
  Rpc.make("revokeInvite", {
    payload: Schema.Struct({
      sortieId: Schema.String,
      inviteId: Schema.String,
    }),
    success: Ok,
    error: Schema.Union([SortieNotFound, InviteOver]),
  }),
  Rpc.make("joinByInvite", {
    payload: Schema.Struct({
      shareToken: Schema.String,
      inviteToken: Schema.String,
    }),
    success: Schema.Struct({ role: Role, name: Schema.String }),
    error: Schema.Union([SortieNotFound, InviteOver]),
  }),
  Rpc.make("changeSortieStatus", {
    payload: StatusInput,
    success: Sortie,
    error: Schema.Union([SortieNotFound, AlreadyAnswered]),
  }),
).middleware(SignedIn);

/** What the pages of Sorties ask its server. */
export class SortiesRpcs extends mine.add(
  Rpc.make("getPlan", {
    payload: Schema.Struct({ token: Schema.String }),
    success: Plan,
    error: SortieNotFound,
  }).middleware(Visited),
  Rpc.make("getSharedSortie", {
    payload: Schema.Struct({ token: Schema.String }),
    success: Schema.NullOr(SharedSortie),
  }),
  /** What the other app says of it. Null when it has none by this key. */
  Rpc.make("getSubject", {
    payload: Schema.Struct({
      app: SubjectAppSchema,
      key: SubjectKey,
      language: Schema.String.check(Schema.isMaxLength(35)),
    }),
    success: Schema.NullOr(SubjectCardSchema),
    error: SubjectAway,
  }),
  Rpc.make("getPublicProfile", {
    payload: Schema.Struct({ handle: Schema.String }),
    success: Schema.NullOr(PublicProfile),
  }),
  Rpc.make("getFlags", {
    success: Flags,
  }),
) {}
