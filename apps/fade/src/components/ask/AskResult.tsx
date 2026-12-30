import type { Asked, Step } from "../../lib/ask/asked";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Undo2 } from "lucide-react";
import { useGoToTool } from "../../hooks/workspace/useGoToTool";
import { useAmount } from "../../i18n/amounts";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { canUndoAskAtom, undoAskAtom } from "../../lib/ask/ask-atoms";
import { moduleOfTool } from "../../lib/assistant/module-tools";
import { activeEditsAtom, editActionAtom } from "../../lib/edits/edits-atoms";
import { holderOf } from "../../lib/edits/transactions";
import { workspaceOf } from "../../lib/workspace/workspaces";

type Begun = Exclude<Asked, { _tag: "None" }>;

/** What an ask did so far, step by step, and how it ended. */
export function AskResult({ asked }: { asked: Begun }) {
  const t = useWords();
  const undo = useAtomSet(undoAskAtom);
  const canUndo = useAtomValue(canUndoAskAtom);
  // The model tries again by itself after a step that was refused.
  const steps = asked.steps.filter(({ state }) => state !== "refused");
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <div role="status" aria-label={t("ask.result")}>
        <Text>
          <Outcome asked={asked} />
        </Text>
      </div>
      {steps.length > 0 && (
        <ul
          aria-label={t("ask.steps")}
          className="m-0 flex list-none flex-wrap gap-1 p-0"
        >
          {steps.map((step) => (
            <li key={step.id}>
              <StepButton step={step} />
            </li>
          ))}
        </ul>
      )}
      {canUndo && (
        <Button
          icon={<Undo2 aria-hidden className="h-4 w-4" />}
          label={t("ask.undo")}
          onClick={() => undo()}
          size="sm"
          variant="secondary"
        />
      )}
    </div>
  );
}

function Outcome({ asked }: { asked: Begun }) {
  const t = useWords();
  if (asked._tag === "Working") return t("ask.working");
  if (asked.ending !== "done") return t(`ask.ended.${asked.ending}`);
  const isSame = asked.after === asked.before;
  // What it says of itself may be wrong, so what it did is said by Fade.
  if (isSame) return `${t("ask.nothing")} ${asked.said}`.trim();
  return asked.said;
}

/** Where the sliders were put. It leads to them. */
function StepButton({ step }: { step: Step }) {
  const t = useWords();
  const words = useModuleWords();
  const amount = useAmount();
  const goTo = useGoToTool();
  const edits = useAtomValue(activeEditsAtom)?.edits;
  const dispatch = useAtomSet(editActionAtom);
  const module = moduleOfTool(step.tool);
  if (!module) return null;
  const sliders = Object.entries(step.sliders);
  return (
    <Button
      isLoading={step.state === "doing"}
      label={t("ask.step", {
        tool: words.label(module),
        sliders: sliders
          .map(([param, value]) =>
            t("ask.slider", {
              slider: words.param(module, param),
              amount: amount(value),
            }),
          )
          .join(", "),
      })}
      onClick={() => {
        const param = sliders[0]?.[0];
        goTo(workspaceOf(module), {
          tool: module.id,
          ...(param !== undefined && { param }),
        });
        // The sliders are those of the chosen step.
        const holder =
          edits && param !== undefined
            ? holderOf(edits.draft, module, param)
            : undefined;
        if (holder) dispatch({ _tag: "select", id: holder.id });
      }}
      size="sm"
      variant="ghost"
    />
  );
}
