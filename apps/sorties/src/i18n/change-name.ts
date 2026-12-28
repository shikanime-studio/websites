import type { ChangeType } from "../lib/changes";
import type { useWords } from "./messages";

/** What a change is, for the list of those that wait. */
export function changeName(
  change: ChangeType,
  t: ReturnType<typeof useWords>,
): string {
  switch (change._tag) {
    case "createSortie":
      return `${t("form.title")}: ${change.title}`;
    case "changeSortieStatus":
      return t("status.moveToNext", { status: t(`status.${change.status}`) });
    case "setWindow":
      return t("plan.changeWindow");
    case "joinSharedSortie":
      return t("join.cta");
    case "leaveSortie":
      return t("join.leave");
    case "saveMyProfile":
      return t("profile.title");
    case "markNotificationRead":
      return t("nav.notifications");
  }
}
