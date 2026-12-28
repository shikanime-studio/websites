import type { Space } from "../../lib/workspace/grid";
import type { Look } from "../../lib/workspace/grid-boxes";
import type { Panel } from "../../lib/workspace/panel-atoms";
import { IconButton } from "@astryxdesign/core/IconButton";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { useAtomValue } from "@effect/atom-react";
import { Ellipsis, Minus } from "lucide-react";
import { usePanelActions } from "../../hooks/workspace/usePanelActions";
import { usePanelDrag } from "../../hooks/workspace/usePanelDrag";
import { usePanels } from "../../hooks/workspace/usePanels";
import { useWords } from "../../i18n/messages";
import { frontOf } from "../../lib/workspace/grid";
import { heldPanelAtom, nameIn } from "../../lib/workspace/panel-atoms";

/** The panels of a space that there are. */
function usePanelsOf(space: Space): readonly Panel[] {
  const { panel } = usePanels();
  return space.panels.flatMap((id) => panel(id) ?? []);
}

/** The panel in front of a space, under its title and those of the others. */
export function PanelFrame({
  space,
  isWide,
}: {
  space: Space;
  isWide: boolean;
}) {
  const t = useWords();
  const { place, panel, change } = usePanels();
  const panels = usePanelsOf(space);
  const held = useAtomValue(heldPanelAtom);
  const front = panel(frontOf(space) ?? "");
  if (!front) return null;
  const title = t(nameIn(front, place).title);

  return (
    <section
      aria-label={title}
      data-panel={front.id}
      className={`flex h-full min-h-0 flex-col ${
        held?.id === front.id ? "opacity-50" : ""
      }`}
    >
      <header className="border-border flex h-7 shrink-0 items-stretch border-b">
        {panels.length === 1 ? (
          <PanelTitle panel={front} />
        ) : (
          <div role="tablist" className="flex min-w-0 flex-1">
            {panels.map((one) => (
              <PanelTab key={one.id} panel={one} isFront={one === front} />
            ))}
          </div>
        )}
        <PanelMenu panel={front} title={title} />
        <IconButton
          icon={<Minus className="h-3.5 w-3.5" />}
          label={t("panel.hide", { panel: title })}
          size="sm"
          variant="ghost"
          onClick={() =>
            change({ _tag: "fold", place, ids: [front.id], isFolded: true })
          }
        />
      </header>
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        <front.Show isWide={isWide} place={place} />
      </div>
    </section>
  );
}

const gripClass =
  "flex min-w-0 cursor-grab touch-none items-center gap-2 select-none active:cursor-grabbing";

/** It moves the panel when it is dragged, and folds it with two clicks. */
function PanelTitle({ panel }: { panel: Panel }) {
  const t = useWords();
  const { place, change } = usePanels();
  const { handlers } = usePanelDrag(panel.id);
  const { title, icon: Icon } = nameIn(panel, place);
  return (
    <div
      className={`${gripClass} flex-1 pl-3`}
      {...handlers}
      onDoubleClick={() =>
        change({ _tag: "fold", place, ids: [panel.id], isFolded: true })
      }
    >
      <h2 className="studio-label m-0 flex min-w-0 items-center gap-2">
        <Icon aria-hidden className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{t(title)}</span>
      </h2>
    </div>
  );
}

function PanelTab({ panel, isFront }: { panel: Panel; isFront: boolean }) {
  const t = useWords();
  const { place, change } = usePanels();
  const { handlers } = usePanelDrag(panel.id);
  const { title, icon: Icon } = nameIn(panel, place);
  return (
    <button
      type="button"
      role="tab"
      aria-selected={isFront}
      className={`${gripClass} studio-label border-b-2 px-3 ${
        isFront
          ? "border-accent-bg text-primary"
          : "text-secondary border-transparent"
      }`}
      {...handlers}
      onClick={() => change({ _tag: "reveal", place, id: panel.id })}
    >
      <Icon aria-hidden className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{t(title)}</span>
    </button>
  );
}

/** What dragging does, for fingers and the keyboard. */
function PanelMenu({ panel, title }: { panel: Panel; title: string }) {
  const t = useWords();
  const actions = usePanelActions(panel);
  return (
    <MoreMenu
      alignment="end"
      icon={<Ellipsis className="h-3.5 w-3.5" />}
      label={t("panel.more", { panel: title })}
      size="sm"
      items={actions.map(({ id, label, run }) => ({ id, label, onClick: run }))}
    />
  );
}

/** A folded space: a title in a column, and in a row an icon for each panel. */
export function FoldedPanels({
  space,
  look,
}: {
  space: Space;
  look: Exclude<Look, "open">;
}) {
  const panels = usePanelsOf(space);
  return (
    <div
      className={`flex h-full ${
        look === "strip" ? "flex-col items-center pt-1" : "items-stretch"
      }`}
    >
      {panels.map((panel) => (
        <FoldedPanel key={panel.id} panel={panel} look={look} />
      ))}
    </div>
  );
}

function FoldedPanel({
  panel,
  look,
}: {
  panel: Panel;
  look: Exclude<Look, "open">;
}) {
  const t = useWords();
  const { place, change } = usePanels();
  const { handlers } = usePanelDrag(panel.id);
  const { title, icon: Icon } = nameIn(panel, place);
  const label = t("panel.show", { panel: t(title) });
  const open = () => change({ _tag: "reveal", place, id: panel.id });
  if (look === "strip") {
    return (
      <div {...handlers}>
        <IconButton
          icon={<Icon className="h-4 w-4" />}
          label={label}
          tooltip={label}
          variant="ghost"
          onClick={open}
        />
      </div>
    );
  }
  return (
    <button
      type="button"
      aria-label={label}
      className={`${gripClass} studio-label flex-1 px-3`}
      {...handlers}
      onClick={open}
    >
      <Icon aria-hidden className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{t(title)}</span>
    </button>
  );
}
