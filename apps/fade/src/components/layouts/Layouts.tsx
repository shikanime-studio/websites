import type { ReactNode } from "react";
import type { LayoutAction } from "../../lib/workspace/layout-atoms";
import { Text } from "@astryxdesign/core/Text";
import { useAtom } from "@effect/atom-react";
import { usePanels } from "../../hooks/workspace/usePanels";
import { useWords } from "../../i18n/messages";
import { savedLayoutsAtom } from "../../lib/workspace/layout-atoms";
import { LayoutCard } from "./LayoutCard";
import { SavedLayoutCard } from "./SavedLayoutCard";
import { SaveLayout } from "./SaveLayout";

/**
 * Those that Fade comes with, as far as the window has room for them, and under
 * them those that were saved. To choose one shows it.
 */
export function Layouts({ onChoose }: { onChoose: () => void }) {
  const t = useWords();
  const { place, change, hasRoomFor } = usePanels();
  const [{ [place]: layouts }, keep] = useAtom(savedLayoutsAtom);
  if (!layouts) return null;

  const { own, ready, saved } = layouts;
  const choose = (action: LayoutAction) => {
    change(action);
    onChoose();
  };
  return (
    <div className="flex flex-col gap-4">
      <Cards label={t("layouts")}>
        <li>
          <LayoutCard
            {...own}
            name={t("layout.own")}
            hint={t("layout.ownHint")}
            onChoose={() => choose({ _tag: "reset", place })}
          />
        </li>
        {ready
          .filter(({ startsIn }) => hasRoomFor(startsIn))
          .map(({ id, title, hint, grid, isUsed }) => (
            <li key={id}>
              <LayoutCard
                {...{ grid, isUsed }}
                name={t(title)}
                hint={t(hint)}
                onChoose={() => choose({ _tag: "ready", place, id })}
              />
            </li>
          ))}
      </Cards>
      <Text type="label">{t("layout.saved")}</Text>
      {saved.length > 0 && (
        <Cards label={t("layout.saved")}>
          {saved.map((layout) => (
            <SavedLayoutCard
              key={layout.name}
              layout={layout}
              names={saved.map(({ name }) => name)}
              onChoose={() => choose({ _tag: "use", place, name: layout.name })}
              onDelete={() =>
                keep({ _tag: "delete", place, name: layout.name })
              }
              onRename={(to) =>
                keep({ _tag: "rename", place, name: layout.name, to })
              }
            />
          ))}
        </Cards>
      )}
      <SaveLayout onSave={(name) => keep({ _tag: "save", place, name })} />
    </div>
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
