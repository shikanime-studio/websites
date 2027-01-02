import type { ReactNode } from "react";
import type { Tried } from "../../lib/plugins/tried";
import { useAtomValue } from "@effect/atom-react";
import { StudioBlockLoading, StudioTogether } from "@shikanime-studio/design";
import { make } from "effect/reactivity/Atom";
import { isMakingAtom } from "../../lib/plugins/tried-atoms";

/** For a module that has nothing to try. */
const neverAtom = make(false);

/** All that its sliders would push down, if they came after it. */
export function OnceMade({
  tried,
  children,
}: {
  tried: Tried | undefined;
  children: ReactNode;
}) {
  const isMaking = useAtomValue(tried ? isMakingAtom(tried) : neverAtom);
  return (
    <StudioTogether
      isRead={!isMaking}
      waiting={<StudioBlockLoading height={132} />}
    >
      {!isMaking && children}
    </StudioTogether>
  );
}
