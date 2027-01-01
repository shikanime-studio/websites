import type { ComponentProps } from "react";
import type { Lack, Lacking } from "../../attention/lack";
import { inWords } from "../../attention/lack";
import { Off } from "./Off";

interface Need {
  id: string;
  /** Why it is missing, if it is. */
  useLack: () => Lack;
  words: Partial<Lacking> | undefined;
}

export interface NeededProps extends Pick<
  ComponentProps<typeof Off>,
  "children"
> {
  /** Always the same ones, in the same order. */
  needs: readonly Need[];
  /** The first that was missing among those before these. */
  found?: { id: string; lack: Lack } | undefined;
}

/** Looks at one need after the other, and tells of the first that is missing. */
export function Needed({ needs, found, children }: NeededProps) {
  const [need, ...others] = needs;
  return need ? (
    <Looked {...{ need, others, found }}>{children}</Looked>
  ) : (
    <Off id={found?.id ?? ""} reason={found?.lack}>
      {children}
    </Off>
  );
}

function Looked({
  need: { id, useLack, words },
  others,
  found,
  children,
}: Omit<NeededProps, "needs"> & { need: Need; others: readonly Need[] }) {
  const lack = inWords(useLack(), words);
  return (
    <Needed found={found ?? (lack && { id, lack })} needs={others}>
      {children}
    </Needed>
  );
}
