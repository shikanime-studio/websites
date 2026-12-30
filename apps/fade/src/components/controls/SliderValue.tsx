import { Text } from "@astryxdesign/core/Text";
import { typographyVars } from "@astryxdesign/core/theme/tokens.stylex";
import { StudioEditableText } from "@shikanime-studio/design";
import * as stylex from "@stylexjs/stylex";
import { Number as EffectNumber, Option } from "effect";
import { useState } from "react";
import { readAmount, useAmount } from "../../i18n/amounts";
import { useWords } from "../../i18n/messages";

const styles = stylex.create({
  value: { fontFamily: typographyVars["--font-family-code"] },
});

interface SliderValueProps {
  /** Of its slider. */
  label: string;
  value: number;
  min: number;
  max: number;
  isDisabled: boolean;
  onChange: (value: number) => void;
}

/** How far a slider is. A double click on it is to type the number. */
export function SliderValue({
  label,
  value,
  min,
  max,
  isDisabled,
  onChange,
}: SliderValueProps) {
  const t = useWords();
  const [isEditing, setIsEditing] = useState(false);
  const written = useAmount()(value);
  const text = (
    <Text
      type="label"
      color="secondary"
      hasTabularNumbers
      xstyle={styles.value}
    >
      {written}
    </Text>
  );
  if (isDisabled) return text;
  return (
    <div className={isEditing ? "flex w-20 text-sm" : ""}>
      <StudioEditableText
        label={t("slider.type", { name: label })}
        value={written}
        // The keyboard of a phone with only numbers can lack the minus.
        inputMode={min < 0 ? "text" : "decimal"}
        isEditing={isEditing}
        onEditingChange={setIsEditing}
        onKeep={(typed) =>
          Option.map(readAmount(typed), (wanted) =>
            onChange(
              EffectNumber.clamp(wanted, { minimum: min, maximum: max }),
            ),
          )
        }
      >
        {text}
      </StudioEditableText>
    </div>
  );
}
