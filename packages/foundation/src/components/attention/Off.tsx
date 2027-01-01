import type { OffProps } from "@shikanime-studio/design";
import type { ReactNode } from "react";
import type { Lack } from "../../attention/lack";
import { StudioOff } from "@shikanime-studio/design";

/**
 * What can't be used now: greyed, with a label on why. Until it is known, a key
 * waits without a label.
 */
export function Off({
  reason,
  children,
}: {
  reason: Lack;
  /** Many things, or a function that greys a single key. */
  children: ReactNode | ((off: OffProps) => ReactNode);
}) {
  return (
    <StudioOff reason={typeof reason === "object" ? reason : undefined}>
      {reason === "unknown" && typeof children === "function"
        ? () => children({ isDisabled: true })
        : children}
    </StudioOff>
  );
}
