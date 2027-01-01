import type { ShownModule } from "../../hooks/plugins/useModules";
import { Switch } from "@astryxdesign/core/Switch";
import { useAtomSet } from "@effect/atom-react";
import { useState } from "react";
import { useInstall } from "../../hooks/plugins/useInstall";
import { switchOf } from "../../lib/plugins/modules";
import { switchPluginAtom } from "../../lib/plugins/switch-atoms";
import { AllowAction } from "../actions/AllowAction";

/**
 * Turns a module on or off. One that is not here yet is off, and comes along
 * when it is turned on, so that every module has the same switch for good.
 */
export function ModuleSwitch({ shown }: { shown: ShownModule }) {
  const install = useInstall();
  const switchModule = useAtomSet(switchPluginAtom);
  const [isAsking, setIsAsking] = useState(false);
  const { module, name, isOff, stopped } = shown;
  const switched = switchOf(module);
  if (switched._tag === "none") return null;
  const turn = (isOn: boolean) => {
    if (switched._tag === "here") switchModule({ id: switched.id, isOn });
    else if (switched.listed._tag === "action") setIsAsking(true);
    else install(switched.listed);
  };
  return (
    <>
      <Switch
        isDisabled={stopped !== undefined}
        isLabelHidden
        label={name}
        value={switched._tag === "here" && !isOff}
        onChange={turn}
      />
      {module._tag === "new" && module.listed._tag === "action" && (
        <AllowAction
          listed={module.listed}
          isOpen={isAsking}
          onOpenChange={setIsAsking}
        />
      )}
    </>
  );
}
