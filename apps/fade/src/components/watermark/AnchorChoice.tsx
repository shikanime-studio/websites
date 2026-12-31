import type { Anchor } from "@shikanime-studio/images";
import { Text } from "@astryxdesign/core/Text";
import { AcrossSchema, DownSchema } from "@shikanime-studio/images";
import { useId } from "react";
import { useWords } from "../../i18n/messages";

const Anchors = DownSchema.literals.flatMap((down) =>
  AcrossSchema.literals.map((across) => ({ across, down }) as const),
);

/** The side or corner of the photo, on a small one. */
export function AnchorChoice({
  anchor,
  onChange,
}: {
  anchor: Anchor;
  onChange: (anchor: Anchor) => void;
}) {
  const t = useWords();
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label={t("watermark.anchor")}
      className="flex flex-col gap-1"
    >
      <Text type="label" color="secondary">
        {t("watermark.anchor")}
      </Text>
      <div className="border-border grid w-36 grid-cols-3 border">
        {Anchors.map(({ across, down }) => {
          const label = t(`watermark.anchor.${down}-${across}`);
          return (
            <label
              key={label}
              title={label}
              className="hover:bg-surface relative has-focus-visible:outline-accent flex h-8 cursor-pointer items-center justify-center has-focus-visible:outline-2 pointer-coarse:h-11"
            >
              <input
                type="radio"
                name={name}
                aria-label={label}
                checked={anchor.across === across && anchor.down === down}
                onChange={() => onChange({ across, down })}
                className="peer absolute inset-0 cursor-pointer opacity-0"
              />
              <span
                aria-hidden
                className="bg-border peer-checked:bg-accent-bg h-1.5 w-1.5 peer-checked:h-2.5 peer-checked:w-5"
              />
            </label>
          );
        })}
      </div>
    </div>
  );
}
