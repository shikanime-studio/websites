import type { ReactNode } from "react";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { sharedFoldersAtom } from "../../lib/delivery/folder-atoms";
import { Panel } from "../pages/Panel";
import { FolderFiles } from "./FolderFiles";
import { FolderMissing } from "./FolderMissing";
import { FolderNotAllowed } from "./FolderNotAllowed";
import { FolderSilent } from "./FolderSilent";

/**
 * The files of a sortie in the folder of its project. `weekly` is what who
 * can't have that folder gets instead, and `children` goes below it.
 */
export function FolderPanel({
  children,
  isMine,
  project,
  token,
  weekly,
}: {
  children: ReactNode;
  isMine: boolean;
  project: string;
  token: string;
  weekly: ReactNode;
}) {
  const t = useWords();
  const again = useAtomRefresh(sharedFoldersAtom);
  return AsyncResult.matchWithError(useAtomValue(sharedFoldersAtom), {
    onInitial: () => (
      <Panel label={t("files.title")}>
        <StudioLoading />
      </Panel>
    ),
    onDefect: () => <FolderSilent onAgain={again} />,
    onError: ({ _tag }) =>
      _tag === "NotConnected" || _tag === "Denied" ? (
        <FolderNotAllowed />
      ) : (
        <FolderSilent onAgain={again} />
      ),
    onSuccess: ({ value }) => {
      const folder = value.find(({ id }) => id === project);
      if (folder) {
        return (
          <>
            <FolderFiles folder={folder} token={token} />
            {children}
          </>
        );
      }
      return isMine ? <FolderMissing token={token} /> : weekly;
    },
  });
}
