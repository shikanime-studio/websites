import type { ReactNode } from "react";
import type { LayoutAction } from "../../lib/workspace/layout-atoms";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomSet } from "@effect/atom-react";
import { usePanels } from "../../hooks/workspace/usePanels";
import { useWords } from "../../i18n/messages";
import { savedLayoutsAtom } from "../../lib/workspace/layout-atoms";
import { LayoutCard } from "./LayoutCard";
import { SavedLayoutCard } from "./SavedLayoutCard";
import { SaveLayout } from "./SaveLayout";

type Shown = NonNullable<
  ReturnType<typeof savedLayoutsAtom.read>[ReturnType<
    typeof usePanels
  >["place"]]
>;

/**
 * Those that Fade comes with, as far as the window has room for them, and under
 * them those that were saved. To choose one shows it.
 */
export function Layouts({ onChoose }: { onChoose: () => void }) {
  const t = useWords();
  const { place, change } = usePanels();
  const [{ [place]: layouts }, keep] = useAtom(savedLayoutsAtom);
  if (!layouts) return null;

  const choose = (action: LayoutAction) => {
    change(action);
    onChoose();
  };
  return (
    <div className="flex flex-col gap-4">
      <ReadyLayouts layouts={layouts} onChoose={choose} />
      <Text type="label">{t("layout.saved")}</Text>
      {layouts.saved.length > 0 && (
        <SavedLayouts saved={layouts.saved} onChoose={choose} />
      )}
      <SaveLayout onSave={(name) => keep({ _tag: "save", place, name })} />
    </div>
  );
}

interface CardsOfProps {
  onChoose: (action: LayoutAction) => void;
}

function ReadyLayouts({
  layouts: { own, ready },
  onChoose,
}: CardsOfProps & { layouts: Shown }) {
  const t = useWords();
  const { place, hasRoomFor } = usePanels();
  return (
    <Cards label={t("layouts")}>
      <li>
        <LayoutCard
          {...own}
          name={t("layout.own")}
          onChoose={() => onChoose({ _tag: "reset", place })}
        />
      </li>
      {ready
        .filter(({ startsIn }) => hasRoomFor(startsIn))
        .map(({ id, title, grid, isUsed }) => (
          <li key={id}>
            <LayoutCard
              {...{ grid, isUsed }}
              name={t(title)}
              onChoose={() => onChoose({ _tag: "ready", place, id })}
            />
          </li>
        ))}
    </Cards>
  );
}

function SavedLayouts({
  saved,
  onChoose,
}: CardsOfProps & Pick<Shown, "saved">) {
  const t = useWords();
  const { place } = usePanels();
  const keep = useAtomSet(savedLayoutsAtom);
  return (
    <Cards label={t("layout.saved")}>
      {saved.map((layout) => {
        const { name } = layout;
        return (
          <SavedLayoutCard
            key={name}
            layout={layout}
            names={saved.map((other) => other.name)}
            onChoose={() => onChoose({ _tag: "use", place, name })}
            onDelete={() => keep({ _tag: "delete", place, name })}
            onRename={(to) => keep({ _tag: "rename", place, name, to })}
          />
        );
      })}
    </Cards>
  );
}

function Cards({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul
      aria-label={label}
      className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,8rem),1fr))] gap-3 p-0"
    >
      {children}
    </ul>
  );
}
