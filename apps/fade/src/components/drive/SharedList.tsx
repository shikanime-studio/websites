import type { ProjectFolder } from "@shikanime-studio/vfs/drive";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { ChevronRight, Users } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { sharedFoldersAtom } from "../../lib/drive/shared-atoms";
import { SharedProblem } from "./SharedProblem";

/** Each project, with whose it is and whether one may add to it. */
export function SharedList({
  onOpen,
}: {
  onOpen: (folder: ProjectFolder) => void;
}) {
  const t = useWords();
  const result = useAtomValue(sharedFoldersAtom);
  const again = useAtomRefresh(sharedFoldersAtom);
  const about = ({ isMine, canAdd, owner }: ProjectFolder) => {
    if (isMine) return t("shared.mine");
    return t(canAdd ? "shared.of" : "shared.ofLooking", { owner });
  };
  if (AsyncResult.isFailure(result) && !result.waiting) {
    return <SharedProblem cause={result.cause} onAgain={again} />;
  }
  if (!AsyncResult.isSuccess(result)) {
    return <StudioLoading />;
  }
  if (result.value.length === 0) return <Text>{t("shared.none")}</Text>;
  return (
    <List>
      {result.value.map((folder) => (
        <ListItem
          key={folder.id}
          label={folder.name}
          description={about(folder)}
          startContent={<Users className="h-4 w-4" />}
          endContent={<ChevronRight className="h-4 w-4" />}
          onClick={() => onOpen(folder)}
        />
      ))}
    </List>
  );
}
