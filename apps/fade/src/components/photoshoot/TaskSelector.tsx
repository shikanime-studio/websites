import type { ShootTask } from "@shikanime-studio/fade-sdk/shoot";
import { Selector } from "@astryxdesign/core/Selector";
import { ShootTaskSchema } from "@shikanime-studio/fade-sdk/shoot";
import { Schema } from "effect";
import { useWords } from "../../i18n/messages";

const isTask = Schema.is(ShootTaskSchema);

/** What someone does on the shoot. */
export function TaskSelector({
  label,
  task,
  isDisabled,
  onChange,
}: {
  readonly label: string;
  readonly task: ShootTask;
  readonly isDisabled: boolean;
  readonly onChange: (task: ShootTask) => void;
}) {
  const t = useWords();
  return (
    <Selector
      isDisabled={isDisabled}
      isLabelHidden
      label={label}
      onChange={(value) => {
        if (isTask(value)) onChange(value);
      }}
      options={ShootTaskSchema.literals.map((value) => ({
        value,
        label: t(`shoot.${value}`),
      }))}
      value={task}
    />
  );
}
