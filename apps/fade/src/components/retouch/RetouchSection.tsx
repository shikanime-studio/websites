import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Trash2 } from "lucide-react";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { activeEditsAtom, isRetouchingAtom } from "../../lib/edits/edits-atoms";
import { toolIcon } from "../../lib/icons";
import {
  retouchActionAtom,
  selectedSpotAtom,
  spotsAtom,
  spotToolAtom,
} from "../../lib/retouch/retouch-atoms";
import { rowStyles } from "../../lib/row-styles";
import { CollapsibleSection } from "../controls/CollapsibleSection";
import { Slider } from "../controls/Slider";
import { BlemishFinder } from "./BlemishFinder";

/** Dust, blemishes and whatever else should not have been there. */
export function RetouchSection() {
  const t = useWords();
  const active = useAtomValue(activeEditsAtom);
  const isRetouching = useAtomValue(isRetouchingAtom);
  const spots = useAtomValue(spotsAtom);
  const selected = useAtomValue(selectedSpotAtom);
  const { size, clone } = useAtomValue(spotToolAtom);
  const retouch = useAtomSet(retouchActionAtom);
  const isPhone = useIsPhone();
  if (!active) return null;

  return (
    <CollapsibleSection
      title={t("retouch")}
      id="sidebarSectionCollapsedRetouch"
      icon={toolIcon("heal")}
    >
      <div className="flex flex-col gap-3 max-md:portrait:gap-4">
        <Button
          label={t(isRetouching ? "retouch.stop" : "retouch.start")}
          size="sm"
          variant={isRetouching ? "primary" : "secondary"}
          onClick={() => retouch({ _tag: "toggle" })}
        />
        {isRetouching && (
          <>
            <BlemishFinder />
            <Text type="supporting">
              {t(isPhone ? "retouch.howPhone" : "retouch.how")}
            </Text>
            <Slider
              label={t("retouch.size")}
              min={0.005}
              max={0.2}
              step={0.005}
              value={size}
              onChange={(value) =>
                retouch({ _tag: "tool", patch: { size: value } })
              }
            />
            <Switch
              label={t("retouch.clone")}
              value={clone}
              onChange={(value) =>
                retouch({ _tag: "tool", patch: { clone: value } })
              }
            />
            <ul aria-label={t("retouch.spots")} className="m-0 list-none p-0">
              {spots.map((spot, index) => (
                <li
                  key={`${spot.x},${spot.y},${spot.fromX},${spot.fromY}`}
                  className="flex items-center gap-1"
                >
                  <Button
                    xstyle={rowStyles.name}
                    label={t("retouch.spot", { number: index + 1 })}
                    size="sm"
                    variant={index === selected ? "secondary" : "ghost"}
                    aria-pressed={index === selected}
                    onClick={() => retouch({ _tag: "select", index })}
                  />
                  <IconButton
                    icon={<Trash2 className="h-4 w-4" />}
                    label={t("retouch.remove", { number: index + 1 })}
                    size="sm"
                    variant="ghost"
                    onClick={() => retouch({ _tag: "remove", index })}
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </CollapsibleSection>
  );
}
