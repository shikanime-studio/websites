import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Trash2 } from "lucide-react";
import { useIsPhone } from "../hooks/useIsPhone";
import { activeEditsAtom, isRetouchingAtom } from "../lib/edits-atoms";
import {
  retouchActionAtom,
  selectedSpotAtom,
  spotsAtom,
  spotToolAtom,
} from "../lib/retouch-atoms";
import { CollapsibleSection } from "./CollapsibleSection";
import { toolIcon } from "./icons";
import { rowStyles } from "./row-styles";
import { Slider } from "./Slider";

/** Dust, blemishes and whatever else should not have been there. */
export function RetouchSection() {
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
      title="Retouch"
      id="sidebarSectionCollapsedRetouch"
      icon={toolIcon("heal")}
    >
      <div className="flex flex-col gap-4">
        <Button
          label={isRetouching ? "Done healing" : "Heal spots"}
          size="sm"
          variant={isRetouching ? "primary" : "secondary"}
          onClick={() => retouch({ _tag: "toggle" })}
        />
        {isRetouching && (
          <>
            <Text type="supporting">
              {isPhone ? "Tap" : "Click on"} a spot, or paint over what should
              go. Drag what is marked to move it, or the place it is covered
              with. {isPhone ? "Two" : "The wheel or two"} fingers move the
              photo.
            </Text>
            <Slider
              label="Spot size"
              min={0.005}
              max={0.2}
              step={0.005}
              value={size}
              onChange={(value) =>
                retouch({ _tag: "tool", patch: { size: value } })
              }
            />
            <Switch
              label="Copy without matching colors"
              value={clone}
              onChange={(value) =>
                retouch({ _tag: "tool", patch: { clone: value } })
              }
            />
            <ul aria-label="Spots" className="m-0 list-none p-0">
              {spots.map((spot, index) => (
                <li
                  key={`${spot.x},${spot.y},${spot.fromX},${spot.fromY}`}
                  className="flex items-center gap-1"
                >
                  <Button
                    xstyle={rowStyles.name}
                    label={`Spot ${index + 1}`}
                    size="sm"
                    variant={index === selected ? "secondary" : "ghost"}
                    aria-pressed={index === selected}
                    onClick={() => retouch({ _tag: "select", index })}
                  />
                  <IconButton
                    icon={<Trash2 className="h-4 w-4" />}
                    label={`Remove spot ${index + 1}`}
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
