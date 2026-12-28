import type { ListedEffect } from "@shikanime-studio/effects/listed";
import type { OwnEffect } from "../../lib/effects/own-effects";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioSettingsGroup } from "@shikanime-studio/design/settings";
import { listedEffects } from "@shikanime-studio/effects/listed";
import { useState } from "react";
import { useEffectName } from "../../hooks/effects/useEffectName";
import { useWords } from "../../i18n/messages";
import { ownEffectsAtom } from "../../lib/effects/own-effect-atoms";
import { isRewritten } from "../../lib/effects/own-effects";
import { effectActionAtom } from "../../lib/effects/write-effects";
import { toolIcon } from "../../lib/icons";
import { updateFor } from "../../lib/plugins/marketplace";
import { DeleteEffect } from "../effects/DeleteEffect";
import { BuiltInPlugins } from "./BuiltInPlugins";
import { EffectState } from "./EffectState";
import { PluginSwitch } from "./PluginSwitch";

/** What someone added, and then what Fade comes with. */
export function InstalledPlugins() {
  const t = useWords();
  const effects = useAtomValue(ownEffectsAtom);
  return (
    <>
      <StudioSettingsGroup title={t("plugins.added")}>
        {effects.length === 0 ? (
          <p className="studio-setting__hint">{t("plugins.addedNone")}</p>
        ) : (
          <ul
            aria-label={t("plugins.added")}
            className="divide-border m-0 list-none divide-y p-0"
          >
            {effects.map((effect) => (
              <AddedPlugin key={effect.key} effect={effect} />
            ))}
          </ul>
        )}
      </StudioSettingsGroup>
      <StudioSettingsGroup title={t("plugins.builtIn")}>
        <BuiltInPlugins />
      </StudioSettingsGroup>
    </>
  );
}

function AddedPlugin({ effect }: { effect: OwnEffect }) {
  const name = useEffectName()(effect);
  const id = effect.effect?.declaration.id;
  const from = useOrigin(effect);
  const listed = updateFor(effect, listedEffects);
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          {id === undefined ? (
            <>
              <span className="font-medium">{name}</span>
              <p className="studio-setting__hint">{from}</p>
            </>
          ) : (
            <PluginSwitch
              id={id}
              label={name}
              icon={toolIcon(id)}
              description={from}
            />
          )}
        </div>
        <DeleteEffect effect={effect} />
      </div>
      <EffectState effect={effect} />
      {listed && <UpdatePlugin effect={effect} listed={listed} />}
    </li>
  );
}

/** Whose it is. One that left the marketplace is still not one's own. */
function useOrigin(effect: OwnEffect): string {
  const t = useWords();
  const { origin } = effect;
  if (!origin) return t("plugins.yours");
  const author = listedEffects.find(({ id }) => id === origin.id)?.author;
  if (author === undefined) return t("plugins.marketplace");
  return t(isRewritten(effect) ? "plugins.rewritten" : "plugins.by", {
    author,
  });
}

function UpdatePlugin({
  effect,
  listed,
}: {
  effect: OwnEffect;
  listed: ListedEffect;
}) {
  const t = useWords();
  const name = useEffectName()(effect);
  const dispatch = useAtomSet(effectActionAtom);
  const [isAsking, setIsAsking] = useState(false);
  const update = () => dispatch({ _tag: "update", key: effect.key, listed });
  return (
    <div>
      <Button
        label={t("plugins.update", { name })}
        size="sm"
        variant="secondary"
        onClick={() => (isRewritten(effect) ? setIsAsking(true) : update())}
      />
      <AlertDialog
        actionLabel={t("plugins.update", { name })}
        description={t("plugins.updateWhy")}
        isOpen={isAsking}
        onAction={update}
        onOpenChange={setIsAsking}
        title={t("plugins.updateTitle", { name })}
      />
    </div>
  );
}
