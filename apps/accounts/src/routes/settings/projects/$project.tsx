import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { FailureText } from "@shikanime-studio/app/failure-text";
import {
  PageShell,
  StudioPageHeader,
  StudioPath,
} from "@shikanime-studio/design";
import { createFileRoute } from "@tanstack/react-router";
import { isSuccess, match } from "effect/reactivity/AsyncResult";
import { EndProject } from "../../../components/projects/EndProject";
import { InviteSomeone } from "../../../components/projects/InviteSomeone";
import { ProjectName } from "../../../components/projects/ProjectName";
import { ProjectPeople } from "../../../components/projects/ProjectPeople";
import { useProjectRefusals } from "../../../hooks/useProjectRefusals";
import { useWords } from "../../../i18n/messages";
import { projectAtom } from "../../../lib/atoms";
import { TRANSFERT_SITE } from "../../../lib/config";

export const Route = createFileRoute("/settings/projects/$project")({
  // Theirs alone, and read with the cookies of the browser.
  ssr: "data-only",
  component: ProjectPage,
});

function ProjectPage() {
  const t = useWords();
  const refusals = useProjectRefusals();
  const result = useAtomValue(projectAtom(Route.useParams().project));
  const page = match(result, {
    onInitial: () => <Skeleton height={320} />,
    onFailure: ({ cause }) => (
      <EmptyState
        headingLevel={1}
        title={t("project.notOpen")}
        actions={
          <div className="flex flex-col items-center gap-4">
            <FailureText cause={cause} own={refusals} />
            <Button href="/settings/projects" label={t("projects")} />
          </div>
        }
      />
    ),
    onSuccess: ({ value: project }) => (
      <>
        <StudioPageHeader
          title={project.name}
          lede={
            project.role === "owner"
              ? t("project.owner")
              : `${t("project.ofOwner", { name: project.owner.name })} · ${t(`project.${project.role}`)}`
          }
        />
        <div className="flex max-w-3xl flex-col gap-6">
          <Card padding={5}>
            <div className="flex flex-col gap-2">
              <Text weight="semibold">{t("project.people")}</Text>
              <ProjectPeople project={project} />
            </div>
          </Card>
          <Card padding={5}>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <Text weight="semibold">{t("project.files")}</Text>
                <Text size="sm" color="secondary">
                  {t("project.filesHint")}
                </Text>
              </div>
              <Button
                href={`${TRANSFERT_SITE}/projects/${project.id}`}
                label={t("project.openFiles")}
                variant="secondary"
              />
            </div>
          </Card>
          <Card padding={5}>
            <InviteSomeone
              project={project.id}
              isOwner={project.role === "owner"}
            />
          </Card>
          <Card padding={5}>
            <ProjectName project={project} />
          </Card>
          <EndProject project={project} />
        </div>
      </>
    ),
  });
  return (
    <>
      <StudioPath
        current={isSuccess(result) ? result.value.name : undefined}
        levels={[{ href: "/settings/projects", label: t("projects") }]}
      />
      <PageShell>{page}</PageShell>
    </>
  );
}
