import type { OffProps, OffReason } from "@shikanime-studio/design";
import type { ReactNode } from "react";
import { StudioOff } from "@shikanime-studio/design";
import { useAttention } from "../../attention/use-attention";

/**
 * What can't be used now: greyed with a label, and told behind the warning sign
 * while it is on the page. Without children it only tells the sign.
 */
export function Off({
  id,
  reason,
  children,
}: {
  /** What is missing. Two places that miss the same thing are told once. */
  id: string;
  reason: OffReason | undefined;
  /** Many things, or a function that greys a single key. */
  children?: ReactNode | ((off: OffProps) => ReactNode);
}) {
  useAttention(reason && { id, ...reason });
  return children === undefined ? null : (
    <StudioOff reason={reason}>{children}</StudioOff>
  );
}
