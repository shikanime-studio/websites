import type { ShownModule } from "../../hooks/plugins/useModules";
import { Button } from "@astryxdesign/core/Button";
import { Switch } from "@astryxdesign/core/Switch";
import { useAtomSet } from "@effect/atom-react";
import { Plus } from "lucide-react";
import { useInstall } from "../../hooks/plugins/useInstall";
import { useWords } from "../../i18n/messages";
import { switchPluginAtom } from "../../lib/plugins/switch-atoms";
import { AddAction } from "../actions/AddAction";

interface ModuleSwitchProps {
  shown: ShownModule;
  /** Whether it is what the page is for. */
  isMain?: boolean;
}

/** Turns a module on or off, or adds one that is not here yet. */
export function ModuleSwitch({ shown, isMain = false }: ModuleSwitchProps) {
  const t = useWords();
  const install = useInstall();
  const switchModule = useAtomSet(switchPluginAtom);
  const { module, name, isOff, stopped } = shown;
  if (module._tag === "new") {
    const { listed } = module;
    if (listed._tag === "action") {
      return <AddAction isMain={isMain} listed={listed} />;
    }
    return (
      <Button
        icon={<Plus className="h-4 w-4" />}
        label={t("plugins.add", { name })}
        size="sm"
        variant={isMain ? "primary" : "secondary"}
        onClick={() => install(listed)}
      >
        {t("plugins.addShort")}
      </Button>
    );
  }
  const { switchId } = module;
  if (switchId === undefined) return null;
  return (
    <Switch
      isDisabled={stopped !== undefined}
      isLabelHidden
      label={name}
      value={!isOff}
      onChange={(isOn) => switchModule({ id: switchId, isOn })}
    />
  );
}
