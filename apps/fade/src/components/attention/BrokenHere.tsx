import type { VitalFeature } from "../../lib/compatibility/features";
import { useAtomValue } from "@effect/atom-react";
import { useAttention } from "@shikanime-studio/foundation/attention";
import { useWords } from "../../i18n/messages";
import {
  adviceAtom,
  brokenAtom,
} from "../../lib/compatibility/compatibility-atoms";

/** Tries at the start what Fade can't do without, and tells what is broken. */
export function BrokenHere() {
  return useAtomValue(brokenAtom).map((feature) => (
    <Broken feature={feature} key={feature} />
  ));
}

function Broken({ feature }: { feature: VitalFeature }) {
  const t = useWords();
  const advice = useAtomValue(adviceAtom(feature));
  useAttention({
    id: feature,
    what: t(`compat.${feature}.broken`),
    ...(advice !== null && { help: t(advice) }),
  });
  return null;
}
