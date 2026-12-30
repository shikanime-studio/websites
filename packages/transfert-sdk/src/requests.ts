import { SignedIn } from "@shikanime-studio/sdk/session";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import {
  LifetimeSchema,
  MAX_MESSAGE_LENGTH,
  MAX_TITLE_LENGTH,
} from "./details";
import { LinkGone, NoRoom, OtherFiles, StudioFull } from "./sending";
import { NewTransfer, OpenedTransfer, TransferId } from "./transfer";

/** Asking others for files: a link where anyone can send some, once or often. */

/** Where the calls below are answered. */
export const requestsPath = "/rpc/requests";

const Message = Schema.String.check(Schema.isMaxLength(MAX_MESSAGE_LENGTH));
const Title = Schema.String.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(MAX_TITLE_LENGTH),
);

export const MAX_NAME_LENGTH = 100;

export const NewRequest = Schema.Struct({
  title: Title,
  /** Empty when the title says it all. */
  message: Message,
  days: LifetimeSchema,
});

const FileRequest = Schema.Struct({
  id: TransferId,
  title: Schema.String,
  message: Schema.String,
  /** In milliseconds. Nobody can send files after it. */
  expiresAt: Schema.Int,
});

/** A request as who made it sees it. */
export const MyRequest = Schema.Struct({
  ...FileRequest.fields,
  /** How often someone sent files. */
  answerCount: Schema.Int,
});

export type MyRequest = (typeof MyRequest)["Type"];

/** Files that someone sent for a request. */
export const ReceivedRow = Schema.Struct({
  /** Of the link where they are, which only opens for who asked. */
  id: TransferId,
  title: Schema.String,
  from: Schema.String,
  fileCount: Schema.Int,
  sizeBytes: Schema.Int,
  /** In milliseconds. */
  expiresAt: Schema.Int,
});

export type ReceivedRow = (typeof ReceivedRow)["Type"];

export const Mine = Schema.Struct({
  requests: Schema.Array(MyRequest),
  received: Schema.Array(ReceivedRow),
});

/** The request as who answers it sees it. */
export const AskedFor = Schema.Struct({
  ...FileRequest.fields,
  /** Who asks. */
  from: Schema.String,
});

export type AskedFor = (typeof AskedFor)["Type"];

/** It was closed, its time is over, or it never was. */
export class RequestGone extends Schema.TaggedError<RequestGone>()(
  "RequestGone",
  {},
) {}

export const Answer = Schema.Struct({
  request: TransferId,
  /** Made by the page, so that trying again goes on with the same files. */
  id: TransferId,
  /** What they call themselves. */
  from: Schema.String.check(
    Schema.isMinLength(1),
    Schema.isMaxLength(MAX_NAME_LENGTH),
  ),
  message: Message,
  files: NewTransfer.fields.files,
});

export class RequestRpcs extends RpcGroup.make(
  Rpc.make("make", {
    payload: NewRequest,
    success: Schema.Struct({ id: TransferId }),
    error: TooFast,
  }),
  Rpc.make("mine", { success: Mine }),
  /** What was sent for it stays. */
  Rpc.make("close", { payload: { id: TransferId } }),
)
  .middleware(SignedIn)
  .add(
    Rpc.make("look", {
      payload: { id: TransferId },
      success: AskedFor,
      error: RequestGone,
    }),
    /** Makes room for files. The contents go to `fileUrl` with the key. */
    Rpc.make("answer", {
      payload: Answer,
      success: OpenedTransfer,
      error: Schema.Union([
        RequestGone,
        NoRoom,
        StudioFull,
        TooFast,
        OtherFiles,
      ]),
    }),
    /** All of them are there: who asked is told, and can open them. */
    Rpc.make("finish", {
      payload: { id: TransferId, uploadKey: Schema.String },
      error: LinkGone,
    }),
  ) {}
