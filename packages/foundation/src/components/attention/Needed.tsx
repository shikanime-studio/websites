import type { OffReason } from "@shikanime-studio/design";
import type { ComponentProps } from "react";
import type { Lack } from "../../attention/lack";
import { inWords } from "../../attention/lack";
import { Off } from "./Off";

interface Need {
  /** Why it is missing, if it is. */
  useLack: () => Lack;
  words: Partial<OffReason> | undefined;
}

export interface NeededProps extends Pick<
  ComponentProps<typeof Off>,
  "children"
> {
  /** Always the same ones, in the same order. */
  needs: readonly Need[];
  /** The first lack among those before these. */
  found?: Lack;
}

/** Looks at one need after the other, and tells of the first that is missing. */
export function Needed({ needs, found, children }: NeededProps) {
  const [need, ...others] = needs;
  return need ? (
    <Looked {...{ need, others, found }}>{children}</Looked>
  ) : (
    <Off reason={found}>{children}</Off>
  );
}

function Looked({
  need: { useLack, words },
  others,
  found,
  children,
}: Omit<NeededProps, "needs"> & { need: Need; others: readonly Need[] }) {
  const lack = inWords(useLack(), words);
  return (
    <Needed found={found ?? lack} needs={others}>
      {children}
    </Needed>
  );
}
