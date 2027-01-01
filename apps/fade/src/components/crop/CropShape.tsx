import type { Aspect } from "../../lib/crop/crop";
import { Selector } from "@astryxdesign/core/Selector";
import { useAtom } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { Aspects, isAspect } from "../../lib/crop/crop";
import { shapeAtom } from "../../lib/crop/framing-atoms";

/** The shapes that have a name. The others say their two numbers. */
const Named: Partial<Record<Aspect, "crop.free" | "crop.original">> = {
  Free: "crop.free",
  Original: "crop.original",
};

/** How wide the crop is for its height. */
export function CropShape() {
  const t = useWords();
  const [aspect, setAspect] = useAtom(shapeAtom);
  return (
    <Selector
      label={t("crop.shape")}
      size="sm"
      options={Aspects.map((value) => {
        const word = Named[value];
        return { value, label: word ? t(word) : value };
      })}
      value={aspect}
      onChange={(value) => setAspect(isAspect(value) ? value : "Free")}
    />
  );
}
