import type { NamedLayout } from "../../hooks/workspace/useLayoutSwitch";
import { Text } from "@astryxdesign/core/Text";
import { useLayoutSwitch } from "../../hooks/workspace/useLayoutSwitch";
import { useWords } from "../../i18n/messages";
import { LayoutDrawing } from "./LayoutDrawing";

/** The layouts while the key to step through them is held. */
export function LayoutSwitcher() {
  const t = useWords();
  const { shown, wanted } = useLayoutSwitch();
  const name = shown?.find(({ id }) => id === wanted)?.name;
  return (
    <>
      <span role="status" className="sr-only">
        {name}
      </span>
      {shown && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4">
          <ul
            aria-label={t("layouts")}
            className="bg-surface border-border m-0 flex max-w-full list-none flex-wrap justify-center gap-2 border p-3 shadow-lg"
          >
            {shown.map((layout) => (
              <Step
                key={layout.id}
                layout={layout}
                isWanted={layout.id === wanted}
              />
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function Step({
  layout: { name, grid },
  isWanted,
}: {
  layout: NamedLayout;
  isWanted: boolean;
}) {
  return (
    <li
      aria-current={isWanted}
      className="aria-current:border-accent-bg flex w-40 flex-col gap-1 border-2 border-transparent p-2"
    >
      <LayoutDrawing grid={grid} />
      <span className="truncate text-center">
        <Text type="label">{name}</Text>
      </span>
    </li>
  );
}
