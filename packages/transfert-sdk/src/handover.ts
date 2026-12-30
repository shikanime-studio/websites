import type { SiteName } from "@shikanime-studio/sdk/site";
import { cloned } from "@shikanime-studio/std/cloned";
import { Schema, Struct } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { MAX_MESSAGE_LENGTH, MAX_TITLE_LENGTH } from "./details";
import { MaxFiles, TransferId } from "./transfer";

/**
 * How an app hands files over to Transfert, for a person to send them there.
 *
 * Both are open in the same browser, so nothing goes over the network: the app
 * opens a page of Transfert out of sight, which keeps the files on this device
 * under an id. Then the person goes to that id. What became of it is asked in
 * the same way. `packages/foundation/src/handover` has both ends.
 */

/** The apps that may, by the name that people know. */
export const handingApps = { fade: "Fade" } as const satisfies Partial<
  Record<SiteName, string>
>;
export const HandingAppSchema = Schema.Literals(Struct.keys(handingApps));
export type HandingApp = (typeof HandingAppSchema)["Type"];

/** The page of Transfert out of sight, with the app that opens it. */
export const handoverPage = (site: string, app: HandingApp): string =>
  `${site}/handover?app=${app}`;

/**
 * The page of an app that Transfert opens out of sight once a link is made. It
 * asks what became of all that the app handed over.
 */
export const handedOverPath = "/handed-over";

/** Nobody can guess it, but it opens nothing on another device. */
export const HandoverId = Schema.String.check(
  Schema.isPattern(/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/, {
    message: "Expected a hand-over",
  }),
);

/** Where the person goes to send them. */
export const handoverUrl = (site: string, id: string): string =>
  `${site}/?handover=${id}`;

const Contents = cloned((value): value is Blob => value instanceof Blob);

const HandedFile = Schema.Struct({
  name: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(255)),
  content: Contents,
});

/** A path of the app itself, and not of another site. */
const Path = Schema.String.check(Schema.isPattern(/^\/(?![/\\])/));

export const HandoverSchema = Schema.Struct({
  id: HandoverId,
  title: Schema.String.check(Schema.isMaxLength(MAX_TITLE_LENGTH)),
  message: Schema.String.check(Schema.isMaxLength(MAX_MESSAGE_LENGTH)),
  files: Schema.Array(HandedFile).check(
    Schema.isMinLength(1),
    Schema.isMaxLength(MaxFiles),
  ),
  /** Where in the app they were, to go back to. */
  back: Path,
});
export type Handover = (typeof HandoverSchema)["Type"];

export const OutcomeSchema = Schema.Union([
  /** Nobody sent them yet, or they are on their way. */
  Schema.TaggedStruct("Open", {}),
  Schema.TaggedStruct("Sent", {
    /** Of the transfer: `transferUrl` has its address. */
    id: TransferId,
    /** In milliseconds. Nobody can get the files after it. */
    expiresAt: Schema.Int,
    /** How many files are behind it: some may have been left out. */
    count: Schema.Int,
  }),
  /** They were not sent in time, or the link is no more. */
  Schema.TaggedStruct("Gone", {}),
]);
export type Outcome = (typeof OutcomeSchema)["Type"];

/** The browser has no room for the files, or lets Transfert keep nothing. */
export class NotKept extends Schema.TaggedError<NotKept>()("NotKept", {
  cause: Schema.Defect(),
}) {}

/** Transfert can't say now: nobody is signed in, or nothing answers. */
export class OutcomeUnknown extends Schema.TaggedError<OutcomeUnknown>()(
  "OutcomeUnknown",
  { cause: Schema.Defect() },
) {}

export class HandoverRpcs extends RpcGroup.make(
  Rpc.make("keep", { payload: HandoverSchema, error: NotKept }),
  Rpc.make("became", {
    payload: { id: HandoverId },
    success: OutcomeSchema,
    error: OutcomeUnknown,
  }),
) {}
