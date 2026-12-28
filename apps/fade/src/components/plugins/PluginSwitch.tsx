import type { LucideIcon } from "lucide-react";
import { Switch } from "@astryxdesign/core/Switch";
import { useAtom } from "@effect/atom-react";
import { switchPluginAtom } from "../../lib/plugins/switch-atoms";

interface PluginSwitchProps {
  /** What the settings call it. */
  id: string;
  label: string;
  icon: LucideIcon;
  description?: string;
}

export function PluginSwitch({ id, icon, ...words }: PluginSwitchProps) {
  const [off, switchPlugin] = useAtom(switchPluginAtom);
  return (
    <Switch
      {...words}
      labelIcon={icon}
      labelPosition="start"
      labelSpacing="spread"
      value={!off.includes(id)}
      onChange={(isOn) => switchPlugin({ id, isOn })}
    />
  );
}
