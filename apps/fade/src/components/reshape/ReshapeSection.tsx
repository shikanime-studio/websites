import { Button } from "@astryxdesign/core/Button";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { Schema } from "effect";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { activeEditsAtom } from "../../lib/edits/edits-atoms";
import { toolIcon } from "../../lib/icons";
import { ReshapeKinds } from "../../lib/reshape/reshape";
import {
  reshapeActionAtom,
  reshapeStrokesAtom,
  reshapeToolAtom,
} from "../../lib/reshape/reshape-atoms";
import { frameToolAtom } from "../../lib/workspace/workspace-atoms";
import { CollapsibleSection } from "../controls/CollapsibleSection";
import { Slider } from "../controls/Slider";

/** Bends the photo by hand, such as a jaw, a waist or a wig. */
export function ReshapeSection() {
  const t = useWords();
  const active = useAtomValue(activeEditsAtom);
  const [frameTool, holdFrameTool] = useAtom(frameToolAtom);
  const strokes = useAtomValue(reshapeStrokesAtom);
  const reshape = useAtomSet(reshapeActionAtom);
  if (!active) return null;
  const isReshaping = frameTool === "reshape";

  return (
    <CollapsibleSection
      title={t("reshape")}
      id="sidebarSectionCollapsedReshape"
      icon={toolIcon("reshape")}
    >
      <div className="flex flex-col gap-3 max-md:portrait:gap-4">
        <Button
          label={t(isReshaping ? "reshape.stop" : "reshape.start")}
          size="sm"
          variant={isReshaping ? "primary" : "secondary"}
          onClick={() => holdFrameTool(isReshaping ? null : "reshape")}
        />
        {isReshaping && <ReshapeSettings />}
        {(isReshaping || strokes.length > 0) && (
          <Button
            label={t("reshape.clear")}
            size="sm"
            variant="ghost"
            isDisabled={strokes.length === 0}
            onClick={() => reshape({ _tag: "clear" })}
          />
        )}
      </div>
    </CollapsibleSection>
  );
}

const isKind = Schema.is(Schema.Literals(ReshapeKinds));

/** What the next stroke does, and how to use it. */
function ReshapeSettings() {
  const t = useWords();
  const [tool, setTool] = useAtom(reshapeToolAtom);
  const isPhone = useIsPhone();
  const move = t(isPhone ? "retouch.movePhone" : "retouch.move");
  return (
    <>
      <div className="flex flex-col gap-2">
        <SegmentedControl
          label={t("reshape.kind")}
          size="sm"
          value={tool.kind}
          onChange={(kind) => isKind(kind) && setTool({ ...tool, kind })}
        >
          {ReshapeKinds.map((kind) => (
            <SegmentedControlItem
              key={kind}
              value={kind}
              label={t(`reshape.kind.${kind}`)}
            />
          ))}
        </SegmentedControl>
        <Text type="supporting">
          {`${t(`reshape.how.${tool.kind}`)} ${move}`}
        </Text>
      </div>
      <Slider
        label={t("reshape.size")}
        min={0.02}
        max={0.5}
        step={0.01}
        value={tool.size}
        onChange={(size) => setTool({ ...tool, size })}
      />
      <Slider
        label={t("reshape.strength")}
        min={0.05}
        max={1}
        step={0.05}
        value={tool.strength}
        onChange={(strength) => setTool({ ...tool, strength })}
      />
    </>
  );
}
