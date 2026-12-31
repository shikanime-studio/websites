import type { ProjectPage } from "@shikanime-studio/fade-sdk/contract";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { mayInProject } from "@shikanime-studio/fade-sdk/roles";
import { Link } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { ArrowLeft } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { sharedListingAtom } from "../../lib/sharing/files-atoms";
import { SharedProblem } from "../drive/SharedProblem";
import { AddSharedFiles } from "./AddSharedFiles";
import { SharedFileRow } from "./SharedFileRow";

/** The files of a project, which everyone in it has in one place. */
export function SharedFiles({
  project: { id: project, role },
  folder,
}: {
  readonly project: ProjectPage;
  readonly folder: string | undefined;
}) {
  const t = useWords();
  const where = { project, folder };
  const listing = sharedListingAtom(where);
  const result = useAtomValue(listing);
  const again = useAtomRefresh(listing);
  const found = AsyncResult.getOrElse(result, () => null);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Text weight="semibold">{found?.name ?? t("sharing.files")}</Text>
        <Text size="sm" color="secondary">
          {t("sharing.filesHint")}
        </Text>
      </div>
      {folder !== undefined && (
        <Link
          className="flex items-center gap-2 text-sm"
          params={{ project }}
          resetScroll={false}
          to="/shared/$project"
        >
          <ArrowLeft aria-hidden size={16} />
          {t("sharing.allFiles")}
        </Link>
      )}
      {AsyncResult.isFailure(result) && !result.waiting ? (
        <SharedProblem cause={result.cause} onAgain={again} />
      ) : found === null ? (
        <StudioLoading />
      ) : found.entries.length === 0 ? (
        <Text color="secondary">{t("sharing.noFiles")}</Text>
      ) : (
        <ul aria-label={t("sharing.files")} className="flex flex-col">
          {found.entries.map((entry) => (
            <SharedFileRow
              key={entry.id}
              canAdd={mayInProject(role, { file: ["add"] })}
              entry={entry}
              where={where}
            />
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          href={`/?shared=${project}`}
          label={t("sharing.openPhotos")}
          variant="primary"
        />
        <AddSharedFiles
          isDisabled={found === null || !mayInProject(role, { file: ["add"] })}
          where={where}
        />
      </div>
    </div>
  );
}
