import type { ReactNode } from "react";
import type { StudioInlineFieldProps } from "./StudioInlineField";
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
 * A text that a double click changes in its place. Not everyone has a mouse, so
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
      {children ?? field.value}
    </span>
  );
}
