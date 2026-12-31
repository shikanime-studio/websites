import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtom } from "@effect/atom-react";
import { InkSchema, LettersSchema } from "@shikanime-studio/images";
import { useWords } from "../../i18n/messages";
import { watermarkChoiceAtom } from "../../lib/watermark/watermark-atoms";

/** What the watermark says, and what its letters look like. */
export function TextChoices() {
  const t = useWords();
  const [{ text, letters, ink }, change] = useAtom(watermarkChoiceAtom);
  return (
    <>
      <TextInput
        label={t("watermark.words")}
        value={text}
        onChange={(value) => change({ text: value })}
      />
      <OneOf
        label={t("watermark.letters")}
        values={LettersSchema.literals}
        value={letters}
        nameOf={(value) => t(`watermark.letters.${value}`)}
        onChange={(value) => change({ letters: value })}
      />
      <OneOf
        label={t("watermark.ink")}
        values={InkSchema.literals}
        value={ink}
        nameOf={(value) => t(`watermark.ink.${value}`)}
        onChange={(value) => change({ ink: value })}
      />
    </>
  );
}

interface OneOfProps<Value extends string> {
  label: string;
  values: readonly Value[];
  value: Value;
  nameOf: (value: Value) => string;
  onChange: (value: Value) => void;
}

/** A few values beside each other, under what they are of. */
function OneOf<Value extends string>({
  label,
  values,
  value,
  nameOf,
  onChange,
}: OneOfProps<Value>) {
  return (
    <div className="flex flex-col gap-1">
      <Text type="label" color="secondary">
        {label}
      </Text>
      <SegmentedControl
        label={label}
        size="sm"
        value={value}
        onChange={(next) => {
          const chosen = values.find((one) => one === next);
          if (chosen !== undefined) onChange(chosen);
        }}
      >
        {values.map((one) => (
          <SegmentedControlItem key={one} value={one} label={nameOf(one)} />
        ))}
      </SegmentedControl>
    </div>
  );
}
