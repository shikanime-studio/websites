import type { ReadError, WriteError } from "@shikanime-studio/vfs";
import type { MessageKey, Say } from "../../i18n/messages";
import type { WaitingState } from "./drive-atoms";
import type { Drive } from "./drives";

/** The words for a drive that did not do it. */
export function driveProblem(
  { _tag }: ReadError | WriteError,
  drive: Drive,
): MessageKey {
  switch (_tag) {
    case "Denied":
      return drive.says.signedOut;
    case "Changed":
    case "NotFound":
    case "NameTaken":
    case "WrongSize":
      return "sync.changed";
    default:
      return `sync.${_tag}`;
  }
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
 * What keeps exports from which drive. A lack of network is not of the drive,
 * and goes by itself.
 */
export const stoppedBy = ({
  stopped,
  by,
}: WaitingState): {
  readonly problem: ReadError | WriteError;
  readonly drive: Drive;
} | null =>
  stopped && by && stopped._tag !== "Unavailable"
    ? { problem: stopped, drive: by }
    : null;
