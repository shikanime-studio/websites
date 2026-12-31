import { Selector } from "@astryxdesign/core/Selector";
import { useStepArea } from "../../hooks/edits/useStepArea";
import { useWords } from "../../i18n/messages";
import { PlaceKinds } from "../../lib/edits/edits";
import { LayerIcons } from "../../lib/icons";

/** Which part of the photo the chosen step is for. What it does stays. */
export function AreaChoice() {
  const t = useWords();
  const { area, setArea } = useStepArea();
  if (area === null) return null;
  return (
    <Selector
      label={t("step.area")}
      size="sm"
      options={PlaceKinds.map((value) => {
        const Icon = LayerIcons[value];
        return {
          ...{ value, label: t(`graph.part.${value}`) },
          icon: <Icon className="h-4 w-4" />,
        };
      })}
      value={area}
      onChange={(value) => {
        const wanted = PlaceKinds.find((kind) => kind === value);
        if (wanted) setArea(wanted);
      }}
    />
  );
}
