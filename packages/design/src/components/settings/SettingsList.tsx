import type { StudioSettingsList } from "../../settings/sections";
import { useId } from "react";
import { useStudioWords } from "../../i18n/words";
import { StudioSettingWay } from "./StudioSettingWay";

/** Every section and page of the settings, in their groups. */
export function SettingsList({
  lists,
  here,
  addressOf,
}: {
  lists: readonly StudioSettingsList[];
  /** The section on screen. */
  here: string;
  addressOf: (section: string) => string;
}) {
  const words = useStudioWords();
  return (
    <nav aria-label={words.settings} className="studio-settings-list">
      {lists.map((list) => (
        <Entries
          key={list.title}
          addressOf={addressOf}
          here={here}
          list={list}
        />
      ))}
    </nav>
  );
}

function Entries({
  list: { title, entries },
  here,
  addressOf,
}: {
  list: StudioSettingsList;
  here: string;
  addressOf: (section: string) => string;
}) {
  const id = useId();
  const listed = entries.filter(
    (entry) => !("content" in entry) || entry.within === undefined,
  );
  if (listed.length === 0) return null;
  return (
    <div>
      <p className="studio-label studio-settings-list__title" id={id}>
        {title}
      </p>
      <ul aria-labelledby={id} className="studio-settings-rows">
        {listed.map((entry) => (
          <li key={entry.id}>
            <StudioSettingWay
              hint={entry.hint}
              href={"href" in entry ? entry.href : addressOf(entry.id)}
              icon={entry.icon}
              isHere={entry.id === here}
              name={entry.title}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
