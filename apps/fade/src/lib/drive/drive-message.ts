import type { MessageKey, Say } from "../../i18n/messages";
import type { DriveProblem, SyncState, WaitingState } from "./drive-atoms";
import type { DriveKind } from "./drives";

/** The words for a drive that did not do it. */
export function driveProblem(
  { _tag }: DriveProblem,
  kind: DriveKind,
): MessageKey {
  switch (_tag) {
    case "Denied":
      return `drive.signedOut.${kind}`;
    case "Changed":
    case "NameTaken":
    case "WrongSize":
      return "sync.changed";
    default:
      return `sync.${_tag}`;
  }
}

/** Where the sync has got to, in one line. */
export function syncStatus(
  { photos: { sending }, edits }: SyncState,
  t: Say,
): string {
  if (sending && sending.total > 0) {
    return t("sync.sending", { count: sending.total, done: sending.done });
  }
  return t(edits.isSynced && !edits.stopped ? "sync.done" : "sync.busy");
}

/** What the user should know, each once. */
export function syncNotices(
  { photos, edits }: SyncState,
  kind: DriveKind,
  t: Say,
): string[] {
  const { strangers } = photos;
  const stopped = photos.stopped ?? edits.stopped;
  const single = [...photos.problems, ...edits.problems].map(
    ({ name, error }) =>
      t("sync.of", { name, problem: t(driveProblem(error, kind)) }),
  );
  return [
    ...(stopped ? [t(driveProblem(stopped, kind))] : []),
    ...(strangers.length > 0
      ? [
          t("sync.strangers", {
            count: strangers.length,
            names: strangers.join(", "),
          }),
        ]
      : []),
    ...new Set(single),
  ];
}

/** What waits for the drive, and why, where that is not a lack of network. */
export function waitingNotice(
  { count, stopped }: WaitingState,
  kind: DriveKind,
  t: Say,
): string | null {
  if (count === 0) return null;
  const isAway = !stopped || stopped._tag === "Unavailable";
  return [
    t("sync.waiting", { count }),
    ...(isAway ? [] : [t(driveProblem(stopped, kind))]),
  ].join(" ");
}

/** Whether connecting again would help. */
export const isSignedOut = ({ photos, edits }: SyncState): boolean =>
  (photos.stopped ?? edits.stopped)?._tag === "Denied";
