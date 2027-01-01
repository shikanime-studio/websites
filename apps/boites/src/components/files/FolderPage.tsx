import { useAtomValue } from "@effect/atom-react";
import { PageShell, StudioContentLoading } from "@shikanime-studio/design";
import { Loaded } from "@shikanime-studio/foundation/loading/loaded";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { folderAddress, wayOf } from "../../lib/files/addresses";
import { folderAtom } from "../../lib/files/files-atoms";
import { CannotOpen } from "../navigation/CannotOpen";
import { FolderSearch } from "../search/FolderSearch";
import { FolderTrail } from "./FolderTrail";
import { FolderView } from "./FolderView";

/** One folder, found by the ids on the way to it. */
export function FolderPage({ path }: { path: string }) {
  const t = useWords();
  const folder = folderAtom(path);
  const result = useAtomValue(folder);
  return (
    <>
      {path ? (
        <FolderTrail
          path={AsyncResult.isSuccess(result) ? result.value.path : []}
        />
      ) : null}
      <PageShell className="grow">
        <Loaded
          atom={folder}
          failed={({ cause }) => (
            <CannotOpen address={folderAddress(wayOf(path))} cause={cause} />
          )}
          waiting={<StudioContentLoading label={t("files.opening")} />}
        >
          {(opened) => (
            <FolderSearch key={path}>
              <FolderView address={path} folder={opened} />
            </FolderSearch>
          )}
        </Loaded>
      </PageShell>
    </>
  );
}
