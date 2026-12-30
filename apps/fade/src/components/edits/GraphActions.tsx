import type { StepAction } from "../../hooks/edits/useStepActions";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { StudioIconButton } from "@shikanime-studio/design";
import { Plus, ScanFace } from "lucide-react";
import { memo } from "react";
import { useStepActions } from "../../hooks/edits/useStepActions";
import { useIsSmall } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { Explain } from "../controls/Explain";

type Actions = readonly StepAction[];

const menuOf = (actions: Actions) =>
  actions.map(({ label, icon: Icon, isDisabled, run }) => ({
    ...{ id: label, label, isDisabled, onClick: run },
    icon: <Icon className="h-4 w-4" />,
  }));

/** As many in a row as there is room for. */
const AboveClass = "grid flex-1 grid-cols-[repeat(auto-fill,1.75rem)]";
/** In two rows, or one in a low panel. */
const BesideClass =
  "hidden grid-cols-6 @sm/steps:grid [@container_steps_(max-height:4.25rem)]:grid-cols-11";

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
  const t = useWords();
  return (
    <div
      className={`border-border flex shrink-0 items-center p-1 ${
        shape === "tall" ? "border-b" : "border-l"
      }`}
    >
      {isSmall ? (
        <ActionMenu actions={actions} />
      ) : shape === "wide" ? (
        <>
          {/* Beside the graph they may not take the room that it needs. */}
          <div className="@sm/steps:hidden">
            <ActionMenu actions={actions} />
          </div>
          <ActionButtons actions={actions} className={BesideClass} />
        </>
      ) : (
        <ActionButtons actions={actions} className={AboveClass} />
      )}
      {/* A panel has it beside its title. */}
      {!shape && <Explain id="steps" name={t("panel.steps")} />}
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
  className,
}: {
  actions: Actions;
  className: string;
}) {
  const t = useWords();
  return (
    <div
      role="group"
      aria-label={t("graph.change")}
      className={`gap-1 ${className}`}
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
          <StudioIconButton
            key={label}
            icon={<Icon className="h-4 w-4" />}
            isDisabled={isDisabled}
            label={label}
            size="sm"
            variant="ghost"
            onClick={run}
          />
        ))}
    </div>
  );
}
