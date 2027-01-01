import type { Title } from "../../i18n/titles";
import type { ToolGroup } from "./tool-groups";
import { isEditGroup } from "./workspaces";

/** The tool that a group is there for, if it has no name of its own. */
export const onlyToolIn = ({ id, name, tools }: ToolGroup) =>
  isEditGroup(id) || name !== undefined || tools.length > 1
    ? undefined
    : tools[0];

/** The name that someone gave a group, or else that of its first tool. */
export function titleOfGroup(
  { id, name, tools: [first = ""] }: ToolGroup,
  titles: ReadonlyMap<string, Title>,
): Title {
  if (isEditGroup(id)) return `workspace.${id}`;
  return name === undefined
    ? (titles.get(first) ?? { own: first })
    : { own: name };
}
