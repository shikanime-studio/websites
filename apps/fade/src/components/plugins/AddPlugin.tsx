import type { ListedPlugin } from "@shikanime-studio/effects/listed";
import { Button } from "@astryxdesign/core/Button";
import { Check, Plus } from "lucide-react";
import { useInstall } from "../../hooks/plugins/useInstall";
import { useWords } from "../../i18n/messages";
import { EffectState } from "./EffectState";

interface AddPluginProps {
  listed: ListedPlugin;
  /** Whether it is what the page is for. */
  isMain?: boolean;
}

/** Adds a plugin, and then says how that goes. */
export function AddPlugin({ listed, isMain = false }: AddPluginProps) {
  const t = useWords();
  const { isAdded, own, install } = useInstall(listed);
  const { name } = listed;
  const Icon = isAdded ? Check : Plus;
  return (
    <>
      <Button
        icon={<Icon className="h-4 w-4" />}
        isDisabled={isAdded}
        label={isAdded ? t("plugins.isAdded") : t("plugins.add", { name })}
        size="sm"
        variant={isMain ? "primary" : "secondary"}
        onClick={install}
      >
        {isAdded || isMain ? undefined : t("plugins.addShort")}
      </Button>
      {own && (
        <div className="basis-full empty:hidden">
          <EffectState effect={own} />
        </div>
      )}
    </>
  );
}
