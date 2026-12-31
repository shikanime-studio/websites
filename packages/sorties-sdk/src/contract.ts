import {
  FoundPersonSchema,
  NameSearch,
  NobodyFound,
} from "@shikanime-studio/accounts-sdk/people";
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
  "guests",
  "notes",
  "title",
  // Too long, mostly.
  "other",
]);

/** Something that was filled in cannot be taken as it is. */
export class Unfit extends Schema.TaggedError<Unfit>()("Unfit", {
  field: Field,
}) {}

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

/** What a sortie is by now, which its date says. */
export const Status = Schema.Literals(["planning", "scheduled", "over"]);

export const Guest = Schema.Struct({
  name: Schema.String,
  email: Schema.String,
});

export const Sortie = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  description: Schema.NullOr(Schema.String),
  status: Status,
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
  createdAt: Schema.Date,
  updatedAt: Schema.Date,
});
export type SortieType = (typeof Sortie)["Type"];

/** A photo from when Sorties kept some itself. */
export const SharedPhotoItem = Schema.Struct({
  id: Schema.String,
  contentType: Schema.String,
  size: Schema.Number,
});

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
  title: Schema.String,
  description: Schema.NullOr(Schema.String),
  status: Status,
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
  /** Who runs it. */
  organiserName: Schema.String,
  /** Everyone else with an account who is on it. */
  attendees: Schema.Array(Schema.String),
  photos: Schema.Array(SharedPhotoItem),
});
export type SharedSortieType = (typeof SharedSortie)["Type"];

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

export const Deliveries = Schema.Struct({
  /** Whether who asks lets Sorties send files in their name. */
  isConnected: Schema.Boolean,
  deliveries: Schema.Array(Delivery),
});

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
  window: Schema.optional(Window),
  title: Schema.String,
  description: Schema.String,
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
  Rpc.make("createSortie", {
    payload: CreateSortieInput,
    success: Sortie,
    error: Unfit,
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
  Rpc.make("getFlags", {
    success: Flags,
  }),
) {}
