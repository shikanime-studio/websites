import type { ReactNode } from "react";
import type { TroubleWords } from "./TroubleText";
import { Link } from "@astryxdesign/core/Link";
import { Popover } from "@astryxdesign/core/Popover";
import { useId, useRef } from "react";
import { WarningIcon } from "../icons/WarningIcon";
import { StudioLeaving } from "../navigation/StudioLeaving";
import { TroubleText } from "./TroubleText";

/** Why something is off, with a few words that stand beside it. */
export interface OffReason extends TroubleWords {
  /** Two or three words on why: "Not in this browser". */
  label: string;
  /** Where it is put right. It stands beside the label, one press away. */
  link?: TroubleWords["link"];
  /** Or a small key that puts it right at once, in the same place. */
  remedy?: ReactNode;
}

/** What greys one key or field of Astryx, and tells why. */
export interface OffProps {
  isDisabled?: true;
  "aria-describedby"?: string;
}

/**
 * What can't be used now, in its place: greyed, with a short label that says
 * why and opens what helps. Without a reason it only shows what is in it. A
 * reason may come and go, as a connection does: what is in it stays, with what
 * was typed there.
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
  const label = reason && <OffLabel id={id} reason={reason} />;
  return (
    <div
      className={reason ? "studio-off" : "studio-off-not"}
      data-one={isOne ? "" : undefined}
    >
      {isOne ? null : label}
      {isOne ? (
        children(reason ? { isDisabled: true, "aria-describedby": id } : {})
      ) : (
        <div
          className={reason ? "studio-off__content" : "studio-off-not"}
          inert={reason !== undefined}
        >
          {children}
        </div>
      )}
      {isOne ? label : null}
    </div>
  );
}

function OffLabel({ id, reason }: { id: string; reason: OffReason }) {
  const { link, remedy, ...said } = reason;
  const { label, what, help } = said;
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
            <TroubleText {...said} />
          </div>
        }
      >
        <button aria-describedby={id} className="studio-off__key" type="button">
          <span>
            <WarningIcon />
            {label}
          </span>
        </button>
      </Popover>
      {link ? (
        <Link color="inherit" hasUnderline href={link.href} size="sm">
          {link.label}
          <StudioLeaving to={link.href} />
        </Link>
      ) : null}
      {remedy}
      {/* Hidden, but still read out for the key that it describes. */}
      <span hidden id={id}>
        {what} {help}
      </span>
    </span>
  );
}
