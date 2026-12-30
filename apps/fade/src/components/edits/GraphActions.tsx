import { memo } from "react";
import { useWords } from "../../i18n/messages";
import { Explain } from "../controls/Explain";
import { AddStep } from "./AddStep";

interface GraphActionsProps {
  shape: "wide" | "tall" | undefined;
}

/**
 * Beside or above the graph, which is drawn anew for each step of a slider. The
 * long menu in here is not.
 */
export const GraphActions = memo(({ shape }: GraphActionsProps) => {
  const t = useWords();
  return (
    <div
      className={`border-border flex shrink-0 items-center p-1 ${
        shape === "tall" ? "border-b" : "border-l"
      } ${shape ? "px-2" : ""}`}
    >
      <AddStep />
      {/* A panel has it beside its title. */}
      {!shape && <Explain id="steps" name={t("panel.steps")} />}
    </div>
  );
});
