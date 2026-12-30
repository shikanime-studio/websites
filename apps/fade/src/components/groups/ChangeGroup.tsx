import type { ToolGroup } from "../../lib/workspace/tool-groups";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useToolGroups } from "../../hooks/workspace/useToolGroups";
import { useWords } from "../../i18n/messages";
import {
  askedGroupAtom,
  homedToolsAtom,
} from "../../lib/workspace/group-atoms";
import { onlyToolIn } from "../../lib/workspace/group-titles";

/**
 * Under the tools of a group that someone made: what asks for its name and what
 * is in it. A tool that is only out on its own goes back at once.
 */
export function ChangeGroup({ group }: { group: ToolGroup }) {
  const t = useWords();
  const ask = useAtomSet(askedGroupAtom);
  const { changeGroup } = useToolGroups();
  const only = onlyToolIn(group);
  const home = useAtomValue(homedToolsAtom).find(({ id }) => id === only)?.home;
  return (
    <div className="flex justify-center py-2">
      <Button
        label={
          home
            ? t("groups.putBack", { group: t(`workspace.${home}`) })
            : t("groups.change")
        }
        onClick={() =>
          home ? changeGroup({ _tag: "delete", id: group.id }) : ask(group)
        }
        size="sm"
        variant="ghost"
      />
    </div>
  );
}
