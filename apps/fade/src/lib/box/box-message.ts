import type { MessageKey, Say } from "../../i18n/messages";
import type { BoxState, BoxStopped } from "./box-atoms";
import { capacityIn } from "@shikanime-studio/std/out-of-capacity";
import { Match } from "effect";

/** The words for what sync does, and for what it can't. */

export const problemOf = Match.typeTags<BoxStopped, MessageKey>()({
  BadName: () => "sync.BadName",
  Changed: () => "sync.changed",
  DatabaseFailed: () => "sync.KeyValueStoreError",
  Denied: () => "box.denied",
  DrawFailed: () => "failed.draw",
  EditsTooNew: () => "sync.EditsTooNew",
  EditsUnreadable: () => "sync.EditsUnreadable",
  EffectTooSlow: () => "failed.slow",
  FilesAway: () => "sync.Unavailable",
  FilesNotAllowed: () => "box.notAllowed",
  FindFailed: () => "people.failed",
  Full: () => "box.full",
  KeyValueStoreError: () => "sync.KeyValueStoreError",
  ModelUnavailable: () => "people.noModel",
  NameTaken: () => "sync.changed",
  NoRoomForFiles: () => "box.full",
  NotesDamaged: () => "sync.EditsUnreadable",
  NotFound: () => "sync.changed",
  NotOpen: () => "failed.engine",
  NotSignedIn: () => "box.signedOut",
  OutOfGpuMemory: () => "failed.draw",
  PictureMissing: () => "backdrop.missing",
  ProjectNotFound: () => "box.gone",
  RpcClientError: () => "failed.engine",
  ServiceLost: () => "failed.helper",
  StudioFull: () => "sync.StudioFull",
  TooManyPixels: () => "failed.draw",
  Unavailable: (error) =>
    capacityIn(error, Date.now()) ? "failed.outOfCapacity" : "sync.Unavailable",
  UnreadablePhoto: () => "sync.EditsUnreadable",
  WorkerError: () => "failed.engine",
  WrongSize: () => "sync.changed",
  XmpDamaged: () => "sync.EditsUnreadable",
});

/** What the switch for the sync can't say: how far it is, or what stops it. */
export function boxStatus({ sending, isSynced, stopped }: BoxState, t: Say) {
  if (stopped) return t(problemOf(stopped));
  if (sending && sending.total > 0) {
    return t("sync.sending", { count: sending.total, done: sending.done });
  }
  return isSynced ? null : t("sync.busy");
}

/** What is wrong with single photos, each once. */
export const boxNotices = (
  { problems }: Pick<BoxState, "problems">,
  t: Say,
): readonly string[] => [
  ...new Set(
    problems.map(({ name, error }) =>
      t("sync.of", { name, problem: t(problemOf(error)) }),
    ),
  ),
];

/** What someone has to do something about. A lack of network goes by itself. */
export const boxTrouble = ({
  stopped,
}: Pick<BoxState, "stopped">): MessageKey | null =>
  stopped && stopped._tag !== "Unavailable" && stopped._tag !== "FilesAway"
    ? problemOf(stopped)
    : null;
