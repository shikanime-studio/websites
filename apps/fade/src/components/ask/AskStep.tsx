import type { RenderPlugin } from "@shikanime-studio/images";
import type { Step } from "../../lib/ask/chat";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Skill } from "@shikanime-studio/harness";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useSkillTitle } from "../../hooks/ask/useSkillTitle";
import { useGoToTool } from "../../hooks/workspace/useGoToTool";
import { useAmount } from "../../i18n/amounts";
import { isMessageKey, useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { inputOf } from "../../lib/ask/step-input";
import { idOf } from "../../lib/assistant/assistant-photos";
import { moduleOfTool } from "../../lib/assistant/module-tools";
import { activeEditsAtom, editActionAtom } from "../../lib/edits/edits-atoms";
import { holderOf } from "../../lib/edits/transactions";
import { liveModulesAtom } from "../../lib/live/live-modules";
import { liveOfTool } from "../../lib/live/live-tools";
import { galleryViewAtom } from "../../lib/photos/gallery-atoms";
import { workspaceOf } from "../../lib/workspace/workspaces";

interface AskStepProps {
  step: Step;
  /** The photo that the ask was about. */
  photo: string;
}

/** One thing that the assistant did. That with sliders leads to them. */
export function AskStep({ step, photo }: AskStepProps) {
  const t = useWords();
  const added = useAtomValue(liveModulesAtom);
  const module = moduleOfTool(step.tool);
  if (module) return <SliderStep module={module} photo={photo} step={step} />;
  if (step.tool === Skill.toolName) return <SkillStep step={step} />;
  const live = liveOfTool(added, step.tool);
  if (live) {
    const name = live.declaration.label;
    return <Text type="supporting">{t("live.used", { name })}</Text>;
  }
  const key = `assistant.tool.${step.tool}`;
  const { label } = inputOf(step.input);
  return (
    <Text type="supporting">
      {label ?? (isMessageKey(key) ? t(key) : step.tool)}
    </Text>
  );
}

/** Which instructions it read, as the settings call them. */
function SkillStep({ step }: { step: Step }) {
  const t = useWords();
  const titleOf = useSkillTitle();
  const { skill = "" } = inputOf(step.input);
  return (
    <Text type="supporting">
      {t("ask.usesSkill", { name: titleOf(skill) })}
    </Text>
  );
}

interface SliderStepProps extends AskStepProps {
  module: RenderPlugin;
}

/** Where the sliders were put. */
function SliderStep({ module, step, photo }: SliderStepProps) {
  const label = useSliderWords(module, step);
  const show = useShowSlider();
  const view = useAtomValue(galleryViewAtom);
  const selected = AsyncResult.getOrElse(view, () => undefined)?.selectedFile;
  const input = inputOf(step.input);
  const isHere = selected && idOf(selected) === (input.photo ?? photo);
  const isDoing = step.state === "doing";
  // The sliders on screen are those of another photo.
  if (!isHere) return <Text type="supporting">{label}</Text>;
  return (
    // In line with the words, which have no room around them.
    <div className="-ms-3">
      <Button
        isLoading={isDoing}
        label={label}
        onClick={() => show(module, Object.keys(input.sliders)[0])}
        size="sm"
        variant="ghost"
      />
    </div>
  );
}

function useSliderWords(module: RenderPlugin, step: Step): string {
  const t = useWords();
  const words = useModuleWords();
  const amount = useAmount();
  const sliders = Object.entries(inputOf(step.input).sliders).map(
    ([param, value]) =>
      t("ask.slider", {
        slider: words.param(module, param),
        amount: amount(value),
      }),
  );
  return t("ask.step", {
    tool: words.label(module),
    sliders: sliders.join(", "),
  });
}

function useShowSlider() {
  const goTo = useGoToTool();
  const edits = useAtomValue(activeEditsAtom)?.edits;
  const dispatch = useAtomSet(editActionAtom);
  return (module: RenderPlugin, param: string | undefined) => {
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
  };
}
