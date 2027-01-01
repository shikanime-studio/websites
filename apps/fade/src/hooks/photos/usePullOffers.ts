import type { PullTarget } from "../../lib/pull/pull";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { curveOf } from "../../lib/edits/curve-picks";
import { pluginIdsAtom } from "../../lib/plugins/plugin-atoms";
import { findPlugin } from "../../lib/plugins/plugins";
import { pullTargetAtom } from "../../lib/pull/pull-atoms";
import { offerOf, Offers } from "../../lib/pull/targets";

/** How a curve is called that is none of those on offer, such as the red one. */
function useOtherName(target: PullTarget): string | null {
  const words = useModuleWords();
  if (offerOf(target) || target.kind !== "curve") return null;
  const plugin = findPlugin(target.module);
  const control = plugin && curveOf(plugin, target);
  if (!control) return null;
  return control.kind === "points"
    ? words.group(control.group)
    : words.control(control);
}

const Other = "other";

/** What a drag on the photo can change, and what it changes now. */
export function usePullOffers() {
  const t = useWords();
  const [target, aim] = useAtom(pullTargetAtom);
  const modules = useAtomValue(pluginIdsAtom);
  const other = useOtherName(target);
  const offers = Offers.map(({ id, label, target: { module } }) => ({
    ...{ value: id, label: t(label), disabled: !modules.includes(module) },
  }));
  return {
    label: t("pull.what"),
    value: offerOf(target)?.id ?? Other,
    options:
      other === null
        ? offers
        : [...offers, { value: Other, label: other, disabled: false }],
    onChange: (id: string) => {
      const offer = Offers.find((one) => one.id === id);
      if (offer) aim(offer.target);
    },
  };
}
