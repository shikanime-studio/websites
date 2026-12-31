import type { ComponentProps, KeyboardEvent, SyntheticEvent } from "react";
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

/** Has the focus as soon as it is there, and can give it back. */
function useBorrowedFocus() {
  const ref = useRef<HTMLInputElement>(null);
  const beforeRef = useRef<Element>(null);
  // It is there because someone asked to type in it.
  useEffect(() => {
    if (document.activeElement === ref.current) return;
    beforeRef.current = document.activeElement;
    ref.current?.focus();
    ref.current?.select();
  }, []);
  const giveBack = () => {
    const { current: before } = beforeRef;
    if (before instanceof HTMLElement && before.isConnected) before.focus();
  };
  return { ref, giveBack };
}

/** Ends the typing once, however many ways out are taken. */
function useLeave({
  value,
  onKeep,
  onLeave,
}: Pick<StudioInlineFieldProps, "value" | "onKeep" | "onLeave">) {
  const isLeftRef = useRef(false);
  return (typed: string) => {
    // Taking the field away also takes the focus from it.
    if (isLeftRef.current) return;
    isLeftRef.current = true;
    if (typed !== value) onKeep(typed);
    onLeave();
  };
}

const stop = (event: SyntheticEvent) => event.stopPropagation();

/** Leaves with what was typed on Enter, and with what was there on Escape. */
const leavingByKey =
  (before: string, leave: (typed: string) => void) =>
  (event: KeyboardEvent<HTMLInputElement>) => {
    // The keys of the page are not for who types.
    event.stopPropagation();
    if (event.nativeEvent.isComposing) return;
    if (event.key !== "Enter" && event.key !== "Escape") return;
    // Nor does it send a form, or close a dialog, around it.
    event.preventDefault();
    leave(event.key === "Enter" ? event.currentTarget.value : before);
  };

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
  const { ref, giveBack } = useBorrowedFocus();
  const leave = useLeave({ value, onKeep, onLeave });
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
      onKeyDown={leavingByKey(value, (typed) => {
        leave(typed);
        // The keyboard goes on from where it was.
        giveBack();
      })}
      // Here the browser's own menu has what is needed, such as to paste.
      onContextMenu={stop}
      onDoubleClick={stop}
      // Dragging in it chooses text, and does not move what is around it.
      onPointerDown={stop}
    />
  );
}
