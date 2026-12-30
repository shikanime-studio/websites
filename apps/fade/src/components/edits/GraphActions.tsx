import type { StepAction } from "../../hooks/edits/useStepActions";
import { IconButton } from "@astryxdesign/core/IconButton";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { Plus, ScanFace } from "lucide-react";
import { memo } from "react";
import { useStepActions } from "../../hooks/edits/useStepActions";
import { useIsSmall } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";

type Actions = readonly StepAction[];

const menuOf = (actions: Actions) =>
  actions.map(({ label, icon: Icon, isDisabled, run }) => ({
    ...{ id: label, label, isDisabled, onClick: run },
    icon: <Icon className="h-4 w-4" />,
  }));

interface GraphActionsProps {
  shape: "wide" | "tall" | undefined;
}

/**
 * What can be done with the chosen step, beside or above the graph. The graph
 * is drawn anew for each step of a slider, and this long menu is not.
 */
export const GraphActions = memo(({ shape }: GraphActionsProps) => {
  const actions = useStepActions();
  const isSmall = useIsSmall();
  return (
    <div
      className={`border-border flex shrink-0 items-center p-1 ${
        shape === "tall" ? "border-b" : "border-l"
      }`}
    >
      {isSmall ? (
        <ActionMenu actions={actions} />
      ) : (
        <ActionButtons
          actions={actions}
          columns={shape === "wide" ? "grid-cols-5" : "grid-cols-9"}
        />
      )}
    </div>
  );
});

function ActionMenu({ actions }: { actions: Actions }) {
  const t = useWords();
  return (
    <MoreMenu
      label={t("graph.change")}
      icon={<Plus className="h-5 w-5" />}
      placement="above"
      alignment="end"
      items={menuOf(actions)}
    />
  );
}

/** A button for each, but for the retouches, which share one. */
function ActionButtons({
  actions,
  columns,
}: {
  actions: Actions;
  columns: string;
}) {
  const t = useWords();
  return (
    <div
      role="group"
      aria-label={t("graph.change")}
      className={`grid gap-1 ${columns}`}
    >
      <MoreMenu
        label={t("graph.retouch")}
        icon={<ScanFace className="h-4 w-4" />}
        size="sm"
        placement="above"
        alignment="end"
        items={menuOf(actions.filter(({ isRetouch }) => isRetouch))}
      />
      {actions
        .filter(({ isRetouch }) => !isRetouch)
        .map(({ label, icon: Icon, isDisabled, run }) => (
          <IconButton
            key={label}
            icon={<Icon className="h-4 w-4" />}
            isDisabled={isDisabled}
            label={label}
            size="sm"
            tooltip={label}
            variant="ghost"
            onClick={run}
          />
        ))}
    </div>
  );
}
