import type { DrivePlace } from "../../lib/drive/drive-place";
import { useAtomValue } from "@effect/atom-react";
import { PageShell, StudioContentLoading } from "@shikanime-studio/design";
import { Cause } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { DrivePlaceContext } from "../../lib/drive/drive-place";
import { ProjectFolders } from "../projects/ProjectFolders";
import { FolderTrail } from "./FolderTrail";
import { FolderView } from "./FolderView";
import { NoFolder } from "./NoFolder";

/** One folder of a drive or a project, found by the ids on the way to it. */
export function DrivePage({
  path,
  place,
}: {
  path: string;
  place: DrivePlace;
}) {
  const t = useWords();
  const result = useAtomValue(place.atoms.folder(path));
  // What stands below the files waits for them, or they would push it down.
  const usage = useAtomValue(place.atoms.usage);
  const isOpening =
    AsyncResult.isInitial(result) || AsyncResult.isInitial(usage);
  const way = AsyncResult.isSuccess(result) ? result.value.path : [];
  return (
    <DrivePlaceContext value={place}>
      {path || place.project !== null ? <FolderTrail path={way} /> : null}
      <PageShell className="grow">
        {AsyncResult.match(result, {
          onInitial: () => <StudioContentLoading label={t("drive.opening")} />,
          onFailure: ({ cause }) => <NoFolder error={Cause.squash(cause)} />,
          onSuccess: ({ value }) => (
            <FolderView address={path} folder={value} />
          ),
        })}
        {place.project === null && path === "" && !isOpening ? (
          <ProjectFolders />
        ) : null}
      </PageShell>
    </DrivePlaceContext>
  );
}
