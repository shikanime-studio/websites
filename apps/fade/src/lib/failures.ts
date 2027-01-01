import type { AlreadyInProject } from "@shikanime-studio/fade-sdk/contract";
import type {
  NotAllowedInProject,
  ProjectNotFound,
  TooMany,
} from "@shikanime-studio/fade-sdk/project";
import type {
  DrawFailed,
  EffectTooSlow,
  NoGpu,
  NotesDamaged,
  NotOpen,
  OutOfGpuMemory,
  UnreadablePhoto,
  XmpDamaged,
} from "@shikanime-studio/images";
import type { PeopleError } from "@shikanime-studio/people";
import type { NotSignedIn } from "@shikanime-studio/sdk/session";
import type { ServiceLost } from "@shikanime-studio/std/worker-service";
import type { ReadError, WriteError } from "@shikanime-studio/vfs";
import type {
  DeviceAway,
  DeviceUnreachable,
} from "@shikanime-studio/vfs/device";
import type { KeyValueStoreError } from "effect/persistence/KeyValueStore";
import type { RpcClientError } from "effect/rpc/RpcClientError";
import type { WorkerError } from "effect/workers/WorkerError";
import type { MessageKey } from "../i18n/messages";
import type { PictureMissing } from "./backdrops/pictures";
import type { DatabaseFailed } from "./database";
import type { ConnectFailed } from "./drive/drives";
import type { EditsTooNew, EditsUnreadable } from "./edits/written-edits";
import type { ExportFailed } from "./export/export";
import type { PutBack } from "./photos/change-file";
import type { PickFailed } from "./photos/fs";
import type {
  NoneFound,
  NothingPicked,
  ProjectGone,
} from "./projects/project-atoms";
import type { WatchEnded } from "./watch/watch";
import type { LogoUnchosen, WatermarkMissing } from "./watermark/watermark";
import { capacityIn } from "@shikanime-studio/std/out-of-capacity";
import { Cause, Match, Option } from "effect";

/** An encoder has no room for so many pixels. */
interface TooManyPixels {
  readonly _tag: "TooManyPixels";
}

/** All that can go wrong with what someone asks Fade to do. */
export type Failure =
  | ReadError
  | WriteError
  | DatabaseFailed
  | ConnectFailed
  | KeyValueStoreError
  | PickFailed
  | DeviceAway
  | DeviceUnreachable
  | NothingPicked
  | NoneFound
  | ProjectGone
  | PictureMissing
  | LogoUnchosen
  | WatermarkMissing
  | UnreadablePhoto
  | NotesDamaged
  | XmpDamaged
  | PutBack
  | EditsTooNew
  | EditsUnreadable
  | NoGpu
  | OutOfGpuMemory
  | DrawFailed
  | EffectTooSlow
  | NotOpen
  | TooManyPixels
  | ExportFailed
  | PeopleError.ModelUnavailable
  | PeopleError.FindFailed
  | NotSignedIn
  | AlreadyInProject
  | NotAllowedInProject
  | ProjectNotFound
  | TooMany
  | RpcClientError
  | ServiceLost
  | WatchEnded
  | WorkerError;

/** Why, and what helps. One without words does not compile. */
const wordsOf = Match.typeTags<Failure, MessageKey>()({
  AlreadyInProject: () => "sharing.alreadyIn",
  BadName: () => "failed.badName",
  Changed: () => "failed.changed",
  ConnectFailed: () => "drive.connectFailed",
  DatabaseFailed: () => "failed.browser",
  Denied: () => "failed.denied",
  DeviceAway: () => "devices.away",
  DeviceUnreachable: () => "devices.unreachable",
  DrawFailed: () => "failed.draw",
  EffectTooSlow: () => "failed.slow",
  ExportFailed: () => "export.ExportFailed",
  FindFailed: () => "people.failed",
  Full: () => "failed.full",
  KeyValueStoreError: () => "failed.browser",
  LogoUnchosen: () => "watermark.unchosen",
  ModelUnavailable: () => "people.noModel",
  NameTaken: () => "failed.changed",
  NoGpu: () => "export.noGpu",
  NoneFound: () => "failed.noneFound",
  EditsTooNew: () => "sync.EditsTooNew",
  EditsUnreadable: () => "sync.EditsUnreadable",
  NotAllowedInProject: () => "box.denied",
  NotesDamaged: () => "rating.damaged",
  NotFound: () => "failed.notFound",
  NothingPicked: () => "project.gone",
  NotSignedIn: () => "box.signedOut",
  NotOpen: () => "failed.engine",
  OutOfGpuMemory: () => "export.OutOfGpuMemory",
  PickFailed: () => "add.folderFailed",
  PictureMissing: () => "backdrop.missing",
  WatermarkMissing: () => "watermark.missing",
  ProjectGone: () => "failed.projectGone",
  ProjectNotFound: () => "box.gone",
  PutBack: () => "rating.putBack",
  // Both are of the workers of this page, and not of a server.
  RpcClientError: () => "failed.engine",
  ServiceLost: () => "failed.helper",
  StudioFull: () => "sync.StudioFull",
  TooMany: () => "sharing.tooMany",
  TooManyPixels: () => "export.TooManyPixels",
  Unavailable: (error) => {
    if (error.where === "browser") return "failed.browser";
    return capacityIn(error, Date.now())
      ? "failed.outOfCapacity"
      : "failed.away";
  },
  UnreadablePhoto: () => "failed.unreadable",
  WatchEnded: () => "watch.ended",
  WorkerError: () => "failed.engine",
  WrongSize: () => "failed.changed",
  XmpDamaged: () => "rating.damaged",
});

/** What to say of what failed. A mistake of ours has no more words than that. */
export const failureOf = (cause: Cause.Cause<Failure>): MessageKey =>
  Option.match(Cause.findErrorOption(cause), {
    onNone: () => "failed.defect",
    onSome: wordsOf,
  });
