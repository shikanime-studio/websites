import type { OffReason } from "@shikanime-studio/design";
import type { ComponentProps } from "react";
import { Off } from "./Off";

export interface NeededProps extends Pick<
  ComponentProps<typeof Off>,
  "children"
> {
  id: string;
  /** Why it is missing, if it is. */
  useReason: () => OffReason | undefined;
}

export function Needed({ id, useReason, children }: NeededProps) {
  return (
    <Off id={id} reason={useReason()}>
      {children}
    </Off>
  );
}
