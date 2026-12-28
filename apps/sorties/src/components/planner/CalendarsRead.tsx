import type { Plan } from "../../lib/types";
import { useWords } from "../../i18n/messages";

/** Who takes part, and whether their calendar could be read. */
export function CalendarsRead({ plan }: { plan: Plan }) {
  const t = useWords();
  return (
    <dl className="studio-readout">
      {plan.people.map((person) => (
        <CalendarLine
          isRead={person.calendar === "read"}
          key={person.id}
          name={person.name}
          state={t(`plan.state.${person.calendar}`)}
        />
      ))}
      {plan.guests.map((guest) => (
        <CalendarLine
          isRead={false}
          key={guest.email}
          name={guest.name || guest.email}
          state={t("plan.state.invited")}
        />
      ))}
    </dl>
  );
}

function CalendarLine({
  isRead,
  name,
  state,
}: {
  isRead: boolean;
  name: string;
  state: string;
}) {
  return (
    <div>
      <dt className="flex min-w-0 items-center gap-2">
        <span
          className={isRead ? "studio-led" : "studio-led studio-led--off"}
        />
        <span className="truncate normal-case">{name}</span>
      </dt>
      <dd>{state}</dd>
    </div>
  );
}
