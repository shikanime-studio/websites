import { Switch } from "@astryxdesign/core/Switch";
import { useAtom } from "@effect/atom-react";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { isTroubleshootingAtom } from "../../lib/troubleshooting/troubleshooting-atoms";
import { Troubleshooting } from "./Troubleshooting";

/** All of it, and a switch for the panel that says the same in the editor. */
export function TroubleshootingSettings() {
  const t = useWords();
  const isPhone = useIsPhone();
  const [isOn, turn] = useAtom(isTroubleshootingAtom);
  return (
    <div className="flex flex-col gap-4">
      <Switch
        description={t(isPhone ? "trouble.panelPhone" : "trouble.panelWhy")}
        isDisabled={isPhone}
        label={t("trouble.panel")}
        onChange={(value) => turn(value)}
        value={isOn}
      />
      <Troubleshooting />
    </div>
  );
}
