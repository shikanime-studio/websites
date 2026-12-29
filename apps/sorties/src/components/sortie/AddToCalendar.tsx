import type { Invitee } from "../../lib/sortie/sharing";
import type { SharedSortie } from "../../lib/types";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { useWords } from "../../i18n/messages";
import { SITE } from "../../lib/config";
import { shareCalendarUrl } from "../../lib/sortie/sharing";

type Dated = Pick<
  SharedSortie,
  | "title"
  | "description"
  | "characterName"
  | "locationName"
  | "locationQuery"
  | "timezone"
  | "durationMinutes"
  | "shareToken"
  | "shootingDate"
>;

/** The date, for the calendar that someone has. Nothing without a date. */
export function AddToCalendar({
  sortie,
  invitees,
}: {
  sortie: Dated;
  invitees: readonly Invitee[];
}) {
  const t = useWords();
  const { shootingDate, shareToken } = sortie;
  if (!shootingDate) return null;
  const google = shareCalendarUrl({
    title: sortie.title,
    details: sortie.description ?? sortie.characterName ?? "",
    location: sortie.locationName ?? sortie.locationQuery ?? "",
    shootingDate,
    timeZone: sortie.timezone,
    durationMinutes: sortie.durationMinutes,
    invitees,
    url: `${SITE}/s/${shareToken}`,
  });
  return (
    <DropdownMenu
      button={{
        label: t("detail.addToCalendar"),
        size: "sm",
        variant: "secondary",
      }}
      items={[
        {
          label: t("sortie.google"),
          onClick: () => {
            window.open(google, "_blank", "noopener,noreferrer");
          },
        },
        {
          label: t("sortie.ics"),
          onClick: () => {
            window.location.assign(`/api/share/${shareToken}/calendar`);
          },
        },
      ]}
    />
  );
}
