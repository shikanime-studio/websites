import type { PickMode } from "../../lib/edits/edits-atoms";
import { Text } from "@astryxdesign/core/Text";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { useAtom } from "@effect/atom-react";
import { Pipette, Plus } from "lucide-react";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { pickModeAtom } from "../../lib/edits/edits-atoms";

const buttons = [
  { mode: "replace", icon: Pipette, label: "range.pick" },
  { mode: "add", icon: Plus, label: "range.add" },
] as const satisfies readonly { mode: PickMode; [key: string]: unknown }[];

/** To take the colors from the photo, in place of the sliders. */
export function PickButtons() {
  const t = useWords();
  const isPhone = useIsPhone();
  const [chosen, choose] = useAtom(pickModeAtom);
  return (
    <>
      <div className="flex gap-2">
        {buttons.map(({ mode, icon: Icon, label }) => (
          <ToggleButton
            key={mode}
            icon={<Icon className="h-4 w-4" />}
            isPressed={chosen === mode}
            label={t(label)}
            size="sm"
            onPressedChange={(isOn) => choose(isOn ? mode : null)}
          />
        ))}
      </div>
      {typeof chosen === "string" && (
        <Text type="supporting">
          {t(isPhone ? "range.hintPhone" : "range.hint")}
        </Text>
      )}
    </>
  );
}
