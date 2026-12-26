import type { DriveProblem, SyncState } from "./drive-atoms";

const photos = (count: number) =>
  `${count} ${count === 1 ? "photo" : "photos"}`;

/** What to tell someone about a drive that did not do it. */
export function driveProblem({ _tag }: DriveProblem): string {
  switch (_tag) {
    case "Denied":
      return "You are signed out of Transfert, or have no drive.";
    case "Unavailable":
      return "The drive did not answer. Fade tries again.";
    case "NotFound":
      return "The folder is no longer in the drive. Turn sync off and on to send it again.";
    case "Full":
      return "There is no room left in the drive.";
    case "BadName":
      return "The drive can't keep a file of this name.";
    case "EditsTooNew":
      return "A newer version of Fade edited it. Refresh this page.";
    case "EditsUnreadable":
      return "The edits in the drive can't be read.";
    case "KeyValueStoreError":
      return "This browser could not read or save its edits.";
    case "Changed":
    case "NameTaken":
    case "WrongSize":
      return "It changed in the meantime. Fade tries again.";
  }
}

/** Where the sync has got to, in one line. */
export function syncStatus({ photos: { sending }, edits }: SyncState): string {
  if (sending && sending.total > 0) {
    return `Sending ${photos(sending.total)}, ${sending.done} done`;
  }
  return edits.isSynced && !edits.stopped ? "Everything is synced" : "Syncing…";
}

/** What the user should know, each once. */
export function syncNotices({ photos: sent, edits }: SyncState): string[] {
  const { strangers } = sent;
  const stopped = sent.stopped ?? edits.stopped;
  const single = [...sent.problems, ...edits.problems].map(
    ({ name, error }) => `${name}: ${driveProblem(error)}`,
  );
  return [
    ...(stopped ? [driveProblem(stopped)] : []),
    ...(strangers.length > 0
      ? [
          `${photos(strangers.length)} left alone, as the drive has another of the same name: ${strangers.join(", ")}`,
        ]
      : []),
    ...new Set(single),
  ];
}
