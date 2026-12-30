import type { ReactNode } from "react";
import type { TroubleWords } from "./TroubleText";
import { Popover } from "@astryxdesign/core/Popover";
import { useId, useRef } from "react";
import { TroubleText } from "./TroubleText";

/** Why something is off, with a few words that stand beside it. */
export interface OffReason extends TroubleWords {
  /** Two or three words on why: "Not in this browser". */
  label: string;
}

/** What greys one key or field of Astryx, and tells why. */
export interface OffProps {
  isDisabled?: true;
  "aria-describedby"?: string;
}

/**
 * What can't be used now, in its place: greyed, with a short label that says
 * why and opens what helps. Without a reason it only shows what is in it.
 */
export function StudioOff({
  reason,
  children,
}: {
  reason: OffReason | undefined;
  /** Many things, greyed as one. For a single key, a function that greys it. */
  children: ReactNode | ((off: OffProps) => ReactNode);
}) {
  const id = useId();
  const isOne = typeof children === "function";
  if (!reason) return isOne ? children({}) : children;
  return (
    <div className="studio-off" data-one={isOne ? "" : undefined}>
      {isOne ? null : <OffLabel id={id} reason={reason} />}
      {isOne ? (
        children({ isDisabled: true, "aria-describedby": id })
      ) : (
        <div className="studio-off__content" inert>
          {children}
        </div>
      )}
      {isOne ? <OffLabel id={id} reason={reason} /> : null}
    </div>
  );
}

function OffLabel({ id, reason }: { id: string; reason: OffReason }) {
  const { label, what, help } = reason;
  const wordsRef = useRef<HTMLDivElement>(null);
  return (
    <span className="studio-off__label">
      <Popover
        alignment="start"
        // The words take the focus, so that they are read out.
        hasAutoFocus={false}
        hasCloseButton={false}
        label={what}
        onOpenChange={(isOpen) => {
          if (isOpen) requestAnimationFrame(() => wordsRef.current?.focus());
        }}
        width="min(20rem, calc(100vw - 2rem))"
        content={
          <div ref={wordsRef} style={{ outline: "none" }} tabIndex={-1}>
            <TroubleText {...reason} />
          </div>
        }
      >
        <button aria-describedby={id} className="studio-off__key" type="button">
          <span>{label}</span>
        </button>
      </Popover>
      {/* Hidden, but still read out for the key that it describes. */}
      <span hidden id={id}>
        {what} {help}
      </span>
    </span>
  );
}
