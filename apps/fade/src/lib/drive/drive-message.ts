import type { MessageKey, Say } from "../../i18n/messages";
import type { DriveProblem, SyncState, WaitingState } from "./drive-atoms";
import type { Drive } from "./drives";

/** The words for a drive that did not do it. */
export function driveProblem({ _tag }: DriveProblem, drive: Drive): MessageKey {
  switch (_tag) {
    case "Denied":
      return drive.says.signedOut;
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
  drive: Drive,
  t: Say,
): string[] {
  const { strangers } = photos;
  const stopped = photos.stopped ?? edits.stopped;
  const single = [...photos.problems, ...edits.problems].map(
    ({ name, error }) =>
      t("sync.of", { name, problem: t(driveProblem(error, drive)) }),
  );
  return [
    ...(stopped ? [t(driveProblem(stopped, drive))] : []),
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
  { count, stopped, by }: WaitingState,
  t: Say,
): string | null {
  if (count === 0) return null;
  const isAway = !stopped || !by || stopped._tag === "Unavailable";
  return [
    t("sync.waiting", { count }),
    ...(isAway ? [] : [t(driveProblem(stopped, by))]),
  ].join(" ");
}

/**
 * What keeps edits or exports from which drive. A lack of network is not of
 * the drive, and goes by itself.
 */
export function stoppedBy(
  { photos, edits }: SyncState,
  drive: Drive | null,
  waiting: WaitingState,
): { readonly problem: DriveProblem; readonly drive: Drive } | null {
  const all = [
    [photos.stopped, drive],
    [edits.stopped, drive],
    [waiting.stopped, waiting.by],
  ] as const;
  for (const [problem, drive] of all) {
    if (problem && drive && problem._tag !== "Unavailable") {
      return { problem, drive };
    }
  }
  return null;
}

/** Whether connecting again would help. */
export const isSignedOut = ({ photos, edits }: SyncState): boolean =>
  (photos.stopped ?? edits.stopped)?._tag === "Denied";
