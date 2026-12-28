import type { parseInvitees } from "../../lib/sortie/sharing";
import { useWords } from "../../i18n/messages";

/** Who was invited, by name, or by address when there is none. */
export function GuestNames({
  guests,
}: {
  guests: ReturnType<typeof parseInvitees>;
}) {
  const t = useWords();
  return guests.length > 0 ? (
    <>
      <h3 className="studio-label">{t("people.guests")}</h3>
      <ul className="flex flex-col gap-1 text-sm">
        {guests.map((guest) => (
          <li className="truncate" key={guest.email}>
            {guest.name || guest.email}
          </li>
        ))}
      </ul>
    </>
  ) : null;
}
