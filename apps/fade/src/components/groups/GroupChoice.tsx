import {
  CheckboxList,
  CheckboxListItem,
} from "@astryxdesign/core/CheckboxList";
import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { useTitles } from "../../i18n/titles";
import {
  homedToolsAtom,
  toolTitlesAtom,
} from "../../lib/workspace/group-atoms";
import { canChange } from "../../lib/workspace/tool-groups";
import { EditGroups } from "../../lib/workspace/workspaces";

/** All tools that can be in a group, under where they start. */
export function GroupChoice({
  chosen,
  onChange,
}: {
  chosen: readonly string[];
  onChange: (chosen: readonly string[]) => void;
}) {
  const t = useWords();
  const titleOf = useTitles();
  const titles = useAtomValue(toolTitlesAtom);
  const tools = useAtomValue(homedToolsAtom);
  return (
    <div className="grid grid-cols-2 gap-4">
      {EditGroups.filter(canChange).map((group) => {
        const here = tools.filter(({ home }) => home === group);
        const isHere = (id: string) => here.some((tool) => tool.id === id);
        return (
          <CheckboxList
            key={group}
            label={t(`workspace.${group}`)}
            value={chosen.filter(isHere)}
            onChange={(next) => {
              const kept = chosen.filter(
                (id) => !isHere(id) || next.includes(id),
              );
              onChange([...kept, ...next.filter((id) => !kept.includes(id))]);
            }}
          >
            {here.map(({ id }) => (
              <CheckboxListItem
                key={id}
                label={titleOf(titles.get(id) ?? { own: id })}
                value={id}
              />
            ))}
          </CheckboxList>
        );
      })}
    </div>
  );
}
