import type { ReactNode } from "react";
import type { StudioInlineFieldProps } from "./StudioInlineField";
import { StudioEditableMark } from "./StudioEditableMark";
import { StudioInlineField } from "./StudioInlineField";

interface StudioEditableTextProps extends Omit<
  StudioInlineFieldProps,
  "onLeave"
> {
  /** Whether the field is there. A menu can open it too. */
  isEditing: boolean;
  onEditingChange: (isEditing: boolean) => void;
  /** How the text looks. Without it, it is the value. */
  children?: ReactNode;
}

/**
 * A text that a double click changes in its place, with dots under it that say
 * so. Not everyone has a mouse, so
 * offer the same in a menu.
 */
export function StudioEditableText({
  isEditing,
  onEditingChange,
  children,
  ...field
}: StudioEditableTextProps) {
  if (isEditing)
    return (
      <StudioInlineField {...field} onLeave={() => onEditingChange(false)} />
    );
  return (
    <span
      className="studio-editable-text"
      title={field.value}
      onDoubleClick={(event) => {
        // What is around it may do something else with a double click.
        event.stopPropagation();
        onEditingChange(true);
      }}
    >
      <StudioEditableMark>{children ?? field.value}</StudioEditableMark>
    </span>
  );
}
