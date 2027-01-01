import type { NamedDesk } from "../../hooks/desks/useDesks";
import { Text } from "@astryxdesign/core/Text";
import { useDeskSwitch } from "../../hooks/desks/useDeskSwitch";
import { useWords } from "../../i18n/messages";
import { DeskView } from "./DeskView";

/** The workspaces while the key to step through them is held. */
export function DeskSwitcher() {
  const t = useWords();
  const { shown, wanted } = useDeskSwitch();
  const name = shown?.find(({ desk }) => desk.id === wanted)?.name;
  return (
    <>
      <span role="status" className="sr-only">
        {name}
      </span>
      {shown && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4">
          <ul
            aria-label={t("workspaces")}
            className="bg-surface border-border m-0 flex max-w-full list-none flex-wrap justify-center gap-2 border p-3 shadow-lg"
          >
            {shown.map((named) => (
              <Step
                key={named.desk.id}
                named={named}
                isWanted={named.desk.id === wanted}
              />
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function Step({
  named: { desk, name },
  isWanted,
}: {
  named: NamedDesk;
  isWanted: boolean;
}) {
  return (
    <li
      aria-current={isWanted}
      className="aria-current:border-accent-bg flex w-64 flex-col gap-1 border-2 border-transparent p-2"
    >
      <DeskView desk={desk} />
      <span className="truncate text-center">
        <Text type="label">{name}</Text>
      </span>
    </li>
  );
}
