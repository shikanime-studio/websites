import type { Gate, Panel } from "@shikanime-studio/modules";
import { Button } from "@astryxdesign/core/Button";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { Slider } from "../controls/Slider";

/** Each slider of a module has this many places to stop. */
const Stops = 100;

interface LiveBlockProps {
  block: Panel.Block;
  answers: Gate.Answers;
  onUse: (used: Panel.Used) => void;
}

/** One thing that a module shows, drawn with the parts of Fade. */
export function LiveBlock({ block, answers, onUse }: LiveBlockProps) {
  const t = useWords();
  switch (block._tag) {
    case "text":
      return (
        <p className="m-0 text-sm wrap-anywhere whitespace-pre-line">
          {block.words}
        </p>
      );
    case "button": {
      const { id, label, needs } = block;
      const isRefused = needs !== undefined && answers.get(needs) === "no";
      return (
        <div>
          <Button
            isDisabled={isRefused}
            label={label}
            onClick={() => onUse({ _tag: "pressed", id })}
            size="sm"
            variant="secondary"
            {...(isRefused && { tooltip: t("live.refused") })}
          />
        </div>
      );
    }
    case "slider":
      return <LiveSlider block={block} onUse={onUse} />;
  }
}

function LiveSlider({
  block: { id, label, min, max, value },
  onUse,
}: Pick<LiveBlockProps, "onUse"> & {
  block: Extract<Panel.Block, { _tag: "slider" }>;
}) {
  const [now, setNow] = useState(value);
  const [told, setTold] = useState(value);
  // Its module put it somewhere else, which then counts.
  if (told !== value) {
    setTold(value);
    setNow(value);
  }
  return (
    <Slider
      {...{ label, min, max }}
      onChange={(value) => {
        setNow(value);
        onUse({ _tag: "moved", id, value });
      }}
      step={(max - min) / Stops}
      value={now}
    />
  );
}
