import type { ReactNode, Ref } from "react";
import { Popover } from "@astryxdesign/core/Popover";
import { useRef } from "react";
import { StudioIconButton } from "../icons/StudioIconButton";
import { WarningIcon } from "../icons/WarningIcon";

/** What is opened. It can take the focus, so that it is read out. */
function Words({
  ref,
  children,
}: {
  ref: Ref<HTMLDivElement>;
  children: ReactNode;
}) {
  return (
    <div ref={ref} style={{ outline: "none" }} tabIndex={-1}>
      {children}
    </div>
  );
}

/** Gives the focus to the words once they are open. */
function useReadOut() {
  const wordsRef = useRef<HTMLDivElement>(null);
  const readOut = (isOpen: boolean) => {
    if (isOpen) requestAnimationFrame(() => wordsRef.current?.focus());
  };
  return [wordsRef, readOut] as const;
}

/**
 * A few words on what is wrong, such as "Not synced". A press opens all of it
 * over the page, so that nothing moves.
 */
export function TroubleKey({
  label,
  what,
  describedBy,
  isShort = false,
  children,
}: {
  /** Three words at most. */
  label: string;
  /** What is wrong, as a sentence. */
  what: string;
  /** Where that stands for who can't see it. */
  describedBy: string;
  /** Only the sign, in a bar that has no room for words. Its bubble has them. */
  isShort?: boolean;
  /** What is opened, such as a `TroubleText`. */
  children: ReactNode;
}) {
  const [words, readOut] = useReadOut();
  return (
    <Popover
      alignment="start"
      // The words take the focus, so that they are read out.
      hasAutoFocus={false}
      hasCloseButton={false}
      label={what}
      onOpenChange={readOut}
      width="min(20rem, calc(100vw - 2rem))"
      content={<Words ref={words}>{children}</Words>}
    >
      {isShort ? (
        <StudioIconButton
          className="studio-off__sign"
          icon={<WarningIcon />}
          label={label}
          size="sm"
          variant="ghost"
        />
      ) : (
        <button
          aria-describedby={describedBy}
          className="studio-off__key"
          type="button"
        >
          <span>
            <WarningIcon />
            <span className="studio-off__words">{label}</span>
          </span>
        </button>
      )}
    </Popover>
  );
}
