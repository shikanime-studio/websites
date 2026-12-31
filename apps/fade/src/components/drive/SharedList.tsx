import type { Project } from "@shikanime-studio/fade-sdk/project";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { ChevronRight, Users } from "lucide-react";
import { useSharedAbout } from "../../hooks/sharing/useSharedAbout";
import { useWords } from "../../i18n/messages";
import { projectsAtom } from "../../lib/sharing/sharing-atoms";
import { SharedProblem } from "./SharedProblem";

/** Each project, with whose it is and what one may do in it. */
export function SharedList({ onOpen }: { onOpen: (project: Project) => void }) {
  const t = useWords();
  const about = useSharedAbout();
  const result = useAtomValue(projectsAtom);
  const again = useAtomRefresh(projectsAtom);
  if (AsyncResult.isFailure(result) && !result.waiting) {
    return <SharedProblem cause={result.cause} onAgain={again} />;
  }
  if (!AsyncResult.isSuccess(result)) {
    return <StudioLoading />;
  }
  if (result.value.length === 0) return <Text>{t("sharing.none")}</Text>;
  return (
    <List>
      {result.value.map((project) => (
        <ListItem
          key={project.id}
          label={project.name}
          description={about(project)}
          startContent={<Users className="h-4 w-4" />}
          endContent={<ChevronRight className="h-4 w-4" />}
          onClick={() => onOpen(project)}
        />
      ))}
    </List>
  );
}
