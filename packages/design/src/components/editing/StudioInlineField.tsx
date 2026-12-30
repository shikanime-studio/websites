import type { ComponentProps } from "react";
import { useEffect, useRef } from "react";

export interface StudioInlineFieldProps {
  /** What it is, for who can't see it. */
  label: string;
  value: string;
  /** The keyboard that a phone shows. */
  inputMode?: ComponentProps<"input">["inputMode"];
  maxLength?: number;
  /** Takes what was typed, when it is not what was there. */
  onKeep: (typed: string) => void;
  /** Typing is over, whether something was kept or not. */
  onLeave: () => void;
}

/**
 * A field in the place of a text, for as long as someone types in it. Enter or
 * a press elsewhere keeps what was typed, and Escape does not.
 */
export function StudioInlineField({
  label,
  value,
  inputMode,
  maxLength = 80,
  onKeep,
  onLeave,
}: StudioInlineFieldProps) {
  const ref = useRef<HTMLInputElement>(null);
  const beforeRef = useRef<Element>(null);
  const isLeftRef = useRef(false);
  // It is there because someone asked to type in it.
  useEffect(() => {
    if (document.activeElement === ref.current) return;
    beforeRef.current = document.activeElement;
    ref.current?.focus();
    ref.current?.select();
  }, []);

  const leave = (typed: string) => {
    // Taking the field away also takes the focus from it.
    if (isLeftRef.current) return;
    isLeftRef.current = true;
    if (typed !== value) onKeep(typed);
    onLeave();
  };
  /** The keyboard goes on from where it was. */
  const leaveByKey = (typed: string) => {
    leave(typed);
    const { current: before } = beforeRef;
    if (before instanceof HTMLElement && before.isConnected) before.focus();
  };
  return (
    <input
      ref={ref}
      aria-label={label}
      className="studio-inline-field"
      defaultValue={value}
      enterKeyHint="done"
      inputMode={inputMode}
      maxLength={maxLength}
      onBlur={({ currentTarget }) => leave(currentTarget.value)}
      onKeyDown={(event) => {
        // The keys of the page are not for who types.
        event.stopPropagation();
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Enter") {
          // Nor does it send a form around it.
          event.preventDefault();
          leaveByKey(event.currentTarget.value);
        }
        if (event.key === "Escape") {
          // Nor does it close a dialog around it.
          event.preventDefault();
          leaveByKey(value);
        }
      }}
      // Here the browser's own menu has what is needed, such as to paste.
      onContextMenu={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      // Dragging in it chooses text, and does not move what is around it.
      onPointerDown={(event) => event.stopPropagation()}
    />
  );
}
