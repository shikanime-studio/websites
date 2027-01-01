import type {
  ComponentProps,
  FocusEvent,
  KeyboardEvent,
  RefObject,
  SyntheticEvent,
} from "react";
import { useEffect, useRef } from "react";

export interface StudioInlineFieldProps {
  /** What it is, for who can't see it. */
  label: string;
  value: string;
  /** The keyboard that a phone shows. */
  inputMode?: ComponentProps<"input">["inputMode"];
  maxLength?: number;
  /** A day and a time have a field of their own, which a phone fills in best. */
  type?: "text" | "datetime-local";
  /**
   * How many lines there are to type in, where a text may have several. Shift
   * and Enter start another one.
   */
  lines?: number;
  /** Takes what was typed, when it is not what was there. */
  onKeep: (typed: string) => void;
  /** Typing is over, whether something was kept or not. */
  onLeave: () => void;
}

type Field = HTMLInputElement | HTMLTextAreaElement;

/** Has the focus as soon as it is there, and can give it back. */
function useBorrowedFocus() {
  const ref = useRef<Field>(null);
  const beforeRef = useRef<Element>(null);
  // A browser writes some values its own way, such as a time without seconds.
  const shownRef = useRef<string>(null);
  // It is there because someone asked to type in it.
  useEffect(() => {
    shownRef.current ??= ref.current?.value ?? null;
    if (document.activeElement === ref.current) return;
    beforeRef.current = document.activeElement;
    ref.current?.focus();
    ref.current?.select();
  }, []);
  const giveBack = () => {
    const { current: before } = beforeRef;
    if (before instanceof HTMLElement && before.isConnected) before.focus();
  };
  return { ref, shownRef, giveBack };
}

/** Ends the typing once, however many ways out are taken. */
function useLeave({
  shownRef,
  onKeep,
  onLeave,
}: Pick<StudioInlineFieldProps, "onKeep" | "onLeave"> & {
  shownRef: RefObject<string | null>;
}) {
  const isLeftRef = useRef(false);
  /** Without a text, what was there stays. */
  return (typed?: string) => {
    // Taking the field away also takes the focus from it.
    if (isLeftRef.current) return;
    isLeftRef.current = true;
    if (typed !== undefined && typed !== shownRef.current) onKeep(typed);
    onLeave();
  };
}

const stop = (event: SyntheticEvent) => event.stopPropagation();

const isLong = ({ currentTarget }: KeyboardEvent<Field>): boolean =>
  currentTarget instanceof HTMLTextAreaElement;

/** Leaves with what was typed on Enter, and with what was there on Escape. */
const leavingByKey =
  (leave: (typed?: string) => void) => (event: KeyboardEvent<Field>) => {
    // The keys of the page are not for who types.
    event.stopPropagation();
    if (event.nativeEvent.isComposing) return;
    if (event.key !== "Enter" && event.key !== "Escape") return;
    // Only a field with several lines does something else with it.
    if (event.key === "Enter" && event.shiftKey && isLong(event)) return;
    // Nor does it send a form, or close a dialog, around it.
    event.preventDefault();
    leave(event.key === "Enter" ? event.currentTarget.value : undefined);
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
  type = "text",
  lines = 1,
  onKeep,
  onLeave,
}: StudioInlineFieldProps) {
  const { ref, shownRef, giveBack } = useBorrowedFocus();
  const leave = useLeave({ shownRef, onKeep, onLeave });
  const field = {
    "aria-label": label,
    className: "studio-inline-field",
    defaultValue: value,
    enterKeyHint: "done",
    inputMode,
    maxLength,
    onBlur: ({ currentTarget }: FocusEvent<Field>) =>
      leave(currentTarget.value),
    onKeyDown: leavingByKey((typed) => {
      leave(typed);
      // The keyboard goes on from where it was.
      giveBack();
    }),
    // Here the browser's own menu has what is needed, such as to paste.
    onContextMenu: stop,
    onDoubleClick: stop,
    // Dragging in it chooses text, and does not move what is around it.
    onPointerDown: stop,
  } as const;
  const take = (element: Field | null) => {
    ref.current = element;
  };
  if (lines > 1) return <textarea {...field} ref={take} rows={lines} />;
  // To the second, as cameras have it.
  const step = type === "datetime-local" ? 1 : undefined;
  return <input {...field} ref={take} step={step} type={type} />;
}
