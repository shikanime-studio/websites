import { useAtom } from "@effect/atom-react";
import { MostMargin } from "@shikanime-studio/images";
import { useWords } from "../../i18n/messages";
import { watermarkChoiceAtom } from "../../lib/watermark/watermark-atoms";
import { Slider } from "../controls/Slider";
import { AnchorChoice } from "./AnchorChoice";
import { KindChoice } from "./KindChoice";
import { LogoChoice } from "./LogoChoice";
import { TextChoices } from "./TextChoices";

/** In shares of the photo, but for the last. */
const Sliders = [
  { id: "size", min: 0.05, max: 1 },
  { id: "margin", min: 0, max: MostMargin },
  { id: "opacity", min: 0.05, max: 1 },
] as const;

/** What is put on the photos that leave Fade, and where. */
export function WatermarkChoices() {
  const [{ kind }] = useAtom(watermarkChoiceAtom);
  return (
    <>
      <KindChoice />
      {kind === "text" && <TextChoices />}
      {kind === "picture" && <LogoChoice />}
      {kind !== "none" && <LayingChoices />}
    </>
  );
}

function LayingChoices() {
  const t = useWords();
  const [choice, change] = useAtom(watermarkChoiceAtom);
  return (
    <>
      <AnchorChoice
        anchor={choice.anchor}
        onChange={(anchor) => change({ anchor })}
      />
      {Sliders.map(({ id, min, max }) => (
        <Slider
          key={id}
          label={t(`watermark.${id}`)}
          min={min}
          max={max}
          step={0.01}
          value={choice[id]}
          onChange={(value) => change({ [id]: value })}
        />
      ))}
    </>
  );
}
