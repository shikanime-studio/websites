import type { OwnEffect } from "../../lib/effects/own-effects";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useEffectName } from "../../hooks/effects/useEffectName";
import { useIsPhone } from "../../hooks/useIsPhone";
import { usePanels } from "../../hooks/workspace/usePanels";
import { useWords } from "../../i18n/messages";
import { ownEffectsAtom } from "../../lib/effects/own-effect-atoms";
import {
  effectActionAtom,
  openEffectAtom,
} from "../../lib/effects/write-effects";
import { toolIcon } from "../../lib/icons";
import { rowStyles } from "../../lib/row-styles";
import { CollapsibleSection } from "../controls/CollapsibleSection";
import { AddEffect } from "./AddEffect";
import { DeleteEffect } from "./DeleteEffect";
import { EffectCode } from "./EffectCode";

/** The effects that someone wrote or was given, and a way to add more. */
export function OwnEffectsSection() {
  const t = useWords();
  const effects = useAtomValue(ownEffectsAtom);
  const isWriting = useAtomValue(openEffectAtom) !== null;
  // A wide window has a panel for the code.
  const isCodeHere = useIsPhone() && isWriting;

  return (
    <CollapsibleSection
      title={t("effects.own")}
      id="sidebarSectionCollapsedOwnEffects"
      icon={toolIcon("ownEffects")}
    >
      {isCodeHere ? (
        <EffectCode />
      ) : (
        <div className="flex flex-col items-start gap-3 max-md:portrait:gap-4">
          <Text type="supporting">{t("effects.why")}</Text>
          {effects.length > 0 && (
            <ul
              aria-label={t("effects.own")}
              className="m-0 flex w-full list-none flex-col gap-1 p-0"
            >
              {effects.map((effect) => (
                <EffectRow key={effect.key} effect={effect} />
              ))}
            </ul>
          )}
          <AddEffect />
        </div>
      )}
    </CollapsibleSection>
  );
}

function EffectRow({ effect }: { effect: OwnEffect }) {
  const t = useWords();
  const { key } = effect;
  const name = useEffectName()(effect);
  const dispatch = useAtomSet(effectActionAtom);
  const { place, change } = usePanels();
  return (
    <li className="flex items-center gap-1">
      <Button
        xstyle={rowStyles.name}
        label={t("effects.codeOf", { name })}
        size="sm"
        variant="ghost"
        onClick={() => {
          dispatch({ _tag: "open", key });
          change({ _tag: "reveal", place, id: "code" });
        }}
      >
        {name}
      </Button>
      <DeleteEffect effect={effect} />
    </li>
  );
}
