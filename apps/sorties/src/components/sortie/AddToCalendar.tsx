import type { Guest } from "../../lib/sortie/sharing";
import type { SharedSortie } from "../../lib/types";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { StudioLeaving } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { SITE } from "../../lib/config";
import { shareCalendarUrl } from "../../lib/sortie/sharing";

export type Dated = Pick<
  SharedSortie,
  | "title"
  | "description"
  | "characterNames"
  | "locationName"
  | "locationAddress"
  | "timezone"
  | "durationMinutes"
  | "shareToken"
  | "startsLocal"
>;

/** The date, for the calendar that someone has. Nothing without a date. */
export function AddToCalendar({
  sortie,
  guests,
}: {
  sortie: Dated;
  guests: readonly Guest[];
}) {
  const t = useWords();
  const { startsLocal, shareToken } = sortie;
  if (!startsLocal) return null;
  const google = shareCalendarUrl({
    title: sortie.title,
    details: sortie.description ?? sortie.characterNames ?? "",
    location: sortie.locationName ?? sortie.locationAddress ?? "",
    startsLocal,
    timeZone: sortie.timezone,
    durationMinutes: sortie.durationMinutes,
    guests,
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
          endContent: <StudioLeaving target="_blank" to={google} />,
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
