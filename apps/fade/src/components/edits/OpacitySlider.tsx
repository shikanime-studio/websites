import { useWords } from "../../i18n/messages";
import { Slider } from "../controls/Slider";

/** How much of a step goes into the photo. */
export function OpacitySlider({
  value,
  onChange,
}: {
  value: number;
  onChange: (opacity: number) => void;
}) {
  const t = useWords();
  return (
    <Slider
      label={t("step.opacity")}
      value={value}
      min={0}
      max={1}
      step={0.01}
      onChange={onChange}
    />
  );
}
