import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { StudioLeavingButton } from "@shikanime-studio/design";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { FADE_SITE } from "../../lib/config";
import { projectsAtom } from "../../lib/drive/drive-atoms";
import { messageOf } from "../../lib/drive/drive-message";
import { ConnectProjects } from "./ConnectProjects";
import { ProjectList } from "./ProjectList";

/** The folders of the projects that someone is in, below their own files. */
export function ProjectFolders({ address = "/drive" }: { address?: string }) {
  const t = useWords();
  const language = useLanguage();
  const user = useStudioUser();
  const result = useAtomValue(projectsAtom);
  if (!user) return null;
  return (
    <section
      aria-labelledby="project-folders"
      className="border-border mt-10 flex flex-col gap-4 border-t pt-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="studio-label" id="project-folders">
            {t("projects.title")}
          </h2>
          <Text color="secondary" size="sm">
            {t("projects.lead")}
          </Text>
        </div>
        <StudioLeavingButton
          href={`${FADE_SITE}/shared`}
          label={t("projects.manage")}
          size="sm"
          variant="secondary"
        />
      </div>
      {AsyncResult.matchWithError(result, {
        onInitial: () => null,
        onDefect: () => <Text size="sm">{t("problem.unknown")}</Text>,
        onError: (error) =>
          error._tag === "NotConnected" ? (
            <ConnectProjects address={address} />
          ) : (
            <Text size="sm">{t(...messageOf(error, language))}</Text>
          ),
        onSuccess: ({ value }) => <ProjectList folders={value} />,
      })}
    </section>
  );
}
