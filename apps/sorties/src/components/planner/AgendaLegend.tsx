import { useWords } from "../../i18n/messages";

/** What the shades of the agenda stand for, of those that are in it. */
export function AgendaLegend({
  isRead,
  isUnread,
  hasDate,
}: {
  /** Whether calendars were read for some of the days shown. */
  isRead: boolean;
  /** Whether they were read, and not for some of the days shown. */
  isUnread: boolean;
  hasDate: boolean;
}) {
  const t = useWords();
  return (
    <div className="studio-label flex flex-wrap gap-x-5 gap-y-2 empty:hidden">
      {isRead ? (
        <>
          <Shade label={t("plan.legendFree")} look="free" />
          <Shade label={t("plan.legendBusy")} look="busy" />
        </>
      ) : null}
      {isUnread ? <Shade label={t("plan.legendUnread")} look="unread" /> : null}
      {hasDate ? <Shade label={t("plan.legendChosen")} look="chosen" /> : null}
    </div>
  );
}

function Shade({
  look,
  label,
}: {
  look: "busy" | "chosen" | "free" | "unread";
  label: string;
}) {
  return (
    <span className="flex items-center gap-2">
      <span className={`calendar-shade calendar-shade--${look}`} />
      {label}
    </span>
  );
}
