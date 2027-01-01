import type { ReactNode } from "react";

interface StudioEditableMarkProps {
  children: ReactNode;
}

/**
 * The one sign that a text can be changed in its place: dots under it, which
 * are there without a mouse too. `StudioEditableText` has it already. This is
 * for a text with a field of its own, such as one on a key.
 */
export function StudioEditableMark({ children }: StudioEditableMarkProps) {
  return <span className="studio-editable-mark">{children}</span>;
}
