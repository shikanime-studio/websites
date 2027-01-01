import type { OffProps } from "@shikanime-studio/design";
import type { ReactNode } from "react";
import type { Lack } from "../../attention/lack";
import { StudioOff } from "@shikanime-studio/design";
import { useAttention } from "../../attention/use-attention";

/**
 * What can't be used now: greyed with a label, and told behind the warning sign
 * while it is on the page. Without children it only tells the sign. Until it is
 * known, a key waits without a label.
 */
export function Off({
  id,
  reason,
  children,
}: {
  /** What is missing. Two places that miss the same thing are told once. */
  id: string;
  reason: Lack;
  /** Many things, or a function that greys a single key. */
  children?: ReactNode | ((off: OffProps) => ReactNode);
}) {
  const known = typeof reason === "object" ? reason : undefined;
  useAttention(
    known && known.kind !== "toSetUp" ? { id, ...known } : undefined,
  );
  if (children === undefined) return null;
  return (
    <StudioOff reason={known}>
      {reason === "unknown" && typeof children === "function"
        ? () => children({ isDisabled: true })
        : children}
    </StudioOff>
  );
}
