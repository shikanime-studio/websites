import type { ModuleSettings, RenderPlugin } from "@shikanime-studio/images";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  isActive,
  paramValues,
  pictureControlOf,
} from "@shikanime-studio/images";
import { useState } from "react";
import { useOwnKeys } from "../../hooks/presets/useOwnKeys";
import { useWords } from "../../i18n/messages";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { isFilledAtom } from "../../lib/fill/fill-atoms";
import { soughtAtom } from "../../lib/workspace/sought-atoms";
import { PictureControl } from "../backdrops/PictureControl";
import { ShapeStatus } from "../people/ShapeStatus";
import { GroupChoice } from "./GroupChoice";
import { GroupSliders } from "./GroupSliders";
import { ModuleControl } from "./ModuleControl";

type ModuleParams = ModuleSettings[string];

interface ModuleControlsProps {
  plugin: RenderPlugin;
  /** The overlay that is edited. */
  id: string;
  settings: ModuleParams;
  /** Where its sliders are, which can be those of a preset that is tried. */
  shown: ModuleParams;
  /** What someone called its points and wheels, by parameter. */
  names: Readonly<Record<string, string>>;
  /** What it draws with, if that was chosen. */
  picture: string | undefined;
}

/** What a plugin has to set, a group at a time where it has many. */
export function ModuleControls(props: ModuleControlsProps) {
  const { plugin, id, settings, shown, names, picture } = props;
  const t = useWords();
  const dispatch = useAtomSet(editActionAtom);
  const ownKeys = useOwnKeys();
  const { groups, group, setGroup, sought } = useParamGroups(plugin);
  const hasPictures = pictureControlOf(plugin)?.group === group;
  const isFilled = useAtomValue(isFilledAtom);
  const ownPicture = isFilled ? undefined : picture;
  const isAtWork = isActive(plugin, { [plugin.id]: settings });
  return (
    <div className="flex flex-col gap-2 max-md:portrait:gap-4" {...ownKeys}>
      <ModuleControl
        plugin={plugin}
        values={paramValues(plugin, { [plugin.id]: shown })}
        {...{ group, names }}
        onGroup={setGroup}
        onChange={(param, value) =>
          dispatch({ _tag: "adjust", module: plugin.id, param, value })
        }
      />
      <GroupChoice
        plugin={plugin}
        {...{ groups, names }}
        value={group}
        onChange={setGroup}
      />
      {hasPictures && (
        <PictureControl
          plugin={plugin}
          layer={id}
          picture={ownPicture}
          whyNot={isFilled ? t("fill.hurdle.otherPicture") : undefined}
        />
      )}
      <GroupSliders
        {...{ plugin, group, sought, shown, names }}
        isWithoutPicture={hasPictures && ownPicture === undefined}
      />
      {plugin.kind === "shape" && isAtWork && <ShapeStatus of={plugin.of} />}
    </div>
  );
}

/** The groups of what can be set, and the one on show. */
function useParamGroups(plugin: RenderPlugin) {
  const specs = Object.values(plugin.params);
  const groups = [...new Set(specs.map((spec) => spec.group ?? ""))];
  const [group, setGroup] = useState(groups[0]!);
  const sought = useAtomValue(soughtAtom);
  const soughtSpec =
    sought?.tool === plugin.id ? plugin.params[sought.param ?? ""] : undefined;
  const soughtGroup = soughtSpec && (soughtSpec.group ?? "");
  if (soughtGroup !== undefined && soughtGroup !== group) setGroup(soughtGroup);
  return { groups, group, setGroup, sought: soughtSpec };
}
