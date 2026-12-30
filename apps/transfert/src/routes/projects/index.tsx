import { Button } from "@astryxdesign/core/Button";
import { useAtomValue } from "@effect/atom-react";
import {
  PageShell,
  StudioPageHeader,
  StudioPath,
} from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import {
  SignInButton,
  useStudioUser,
} from "@shikanime-studio/foundation/auth/client";
import { createFileRoute } from "@tanstack/react-router";
import { isSuccess } from "effect/reactivity/AsyncResult";
import { ProjectFolders } from "../../components/projects/ProjectFolders";
import { useWords, wordIn } from "../../i18n/messages";
import { projectsAtom } from "../../lib/drive/drive-atoms";
import { wayBack } from "../../lib/projects/way-back";

/**
 * The folders of someone's projects. The other apps send people here to let
 * Transfert see them, with the page to go back to as `from`.
 */
export const Route = createFileRoute("/projects/")({
  validateSearch: (search: { from?: unknown }): { from?: string } =>
    typeof search.from === "string" ? { from: search.from } : {},
  ssr: false,
  head: () => ({
    meta: [
      { title: `${wordIn(currentLanguage(), "projects.title")} | Transfert` },
    ],
  }),
  component: ProjectsRoute,
});

function ProjectsRoute() {
  const t = useWords();
  const user = useStudioUser();
  const isReady = isSuccess(useAtomValue(projectsAtom));
  const back = wayBack(Route.useSearch().from);
  const address =
    back === null
      ? "/projects"
      : `/projects?from=${encodeURIComponent(back.href)}`;
  return (
    <>
      <StudioPath
        current={t("projects.title")}
        levels={[{ href: "/drive", label: t("nav.drive") }]}
      />
      <PageShell className="grow">
        <StudioPageHeader
          actions={
            back === null ? null : (
              <Button
                href={back.href}
                label={t("projects.back", { app: back.app })}
                variant={isReady ? "primary" : "secondary"}
              />
            )
          }
          title={t("projects.title")}
        />
        {user === null ? (
          <div className="mt-6">
            <SignInButton callbackURL={address} size="md" />
          </div>
        ) : (
          <ProjectFolders address={address} />
        )}
      </PageShell>
    </>
  );
}
