import type {
  DrawFailed,
  EffectTooSlow,
  NoGpu,
  NotesDamaged,
  NotOpen,
  OutOfGpuMemory,
  StepsDamaged,
  StepsMissing,
  UnreadablePhoto,
  XmpDamaged,
} from "@shikanime-studio/images";
import type { PeopleError } from "@shikanime-studio/people";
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
import type { ExportFailed } from "./export/export";
import type { StepsTooNew } from "./export/layered-file";
import type { PickFailed } from "./photos/fs";
import type {
  NoneFound,
  NothingPicked,
  ProjectGone,
} from "./projects/project-atoms";
import type { PutBack } from "./ratings/write-files";
import type { ReleaseEmpty } from "./releases/release-atoms";
import type { WatermarkMissing } from "./watermark/watermark";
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
  | KeyValueStoreError
  | PickFailed
  | DeviceAway
  | DeviceUnreachable
  | NothingPicked
  | NoneFound
  | ProjectGone
  | ReleaseEmpty
  | PictureMissing
  | WatermarkMissing
  | UnreadablePhoto
  | NotesDamaged
  | XmpDamaged
  | PutBack
  | NoGpu
  | OutOfGpuMemory
  | DrawFailed
  | EffectTooSlow
  | NotOpen
  | TooManyPixels
  | ExportFailed
  | StepsMissing
  | StepsDamaged
  | StepsTooNew
  | PeopleError.ModelUnavailable
  | PeopleError.FindFailed
  | RpcClientError
  | WorkerError;

/** Why, and what helps. One without words does not compile. */
const wordsOf = Match.typeTags<Failure, MessageKey>()({
  BadName: () => "failed.badName",
  Changed: () => "failed.changed",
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
  ModelUnavailable: () => "people.noModel",
  NameTaken: () => "failed.changed",
  NoGpu: () => "export.noGpu",
  NoneFound: () => "failed.noneFound",
  NotesDamaged: () => "rating.damaged",
  NotFound: () => "failed.notFound",
  NothingPicked: () => "project.gone",
  NotOpen: () => "failed.engine",
  OutOfGpuMemory: () => "export.OutOfGpuMemory",
  PickFailed: () => "add.folderFailed",
  PictureMissing: () => "backdrop.missing",
  WatermarkMissing: () => "watermark.missing",
  ProjectGone: () => "failed.projectGone",
  ReleaseEmpty: () => "failed.releaseEmpty",
  PutBack: () => "rating.putBack",
  // Both are of the workers of this page, and not of a server.
  RpcClientError: () => "failed.engine",
  StepsDamaged: () => "version.fromFileDamaged",
  StepsMissing: () => "version.fromFileNone",
  StepsTooNew: () => "version.fromFileTooNew",
  StudioFull: () => "sync.StudioFull",
  TooManyPixels: () => "export.TooManyPixels",
  Unavailable: () => "failed.away",
  UnreadablePhoto: () => "failed.unreadable",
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
