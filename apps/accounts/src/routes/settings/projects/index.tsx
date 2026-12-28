import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSuspense } from "@effect/atom-react";
import { PageShell, StudioPageHeader } from "@shikanime-studio/design";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { Suspense } from "react";
import { Invitations } from "../../../components/projects/Invitations";
import { MakeProject } from "../../../components/projects/MakeProject";
import { useWords } from "../../../i18n/messages";
import { projectsAtom } from "../../../lib/atoms";

export const Route = createFileRoute("/settings/projects/")({
  // Theirs alone, and read with the cookies of the browser.
  ssr: "data-only",
  component: ProjectsPage,
});

function ProjectsPage() {
  const t = useWords();
  return (
    <PageShell>
      <StudioPageHeader lede={t("projects.lead")} title={t("projects")} />
      <div className="flex max-w-3xl flex-col gap-6">
        <Suspense fallback={<Skeleton height={160} />}>
          <Invitations />
          <ProjectList />
        </Suspense>
        <MakeProject />
      </div>
    </PageShell>
  );
}

function ProjectList() {
  const t = useWords();
  const projects = useAtomSuspense(projectsAtom).value;
  if (projects.length === 0) {
    return (
      <EmptyState
        title={t("projects.none")}
        description={t("projects.noneHint")}
      />
    );
  }
  return (
    <Card padding={0}>
      <ul aria-label={t("projects")} className="flex flex-col">
        {projects.map(({ id, name, owner, role }) => (
          <li key={id} className="border-border border-t first:border-t-0">
            <Link
              to="/settings/projects/$project"
              params={{ project: id }}
              className="hover:bg-surface focus-visible:ring-primary flex items-center gap-3 px-4 py-3 transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <Text size="sm" weight="semibold" maxLines={1}>
                  {name}
                </Text>
                <Text size="sm" color="secondary" maxLines={1}>
                  {role === "owner"
                    ? t("project.owner")
                    : `${t("project.ofOwner", { name: owner.name })} · ${t(`project.${role}`)}`}
                </Text>
              </span>
              <ChevronRight
                size={18}
                aria-hidden
                className="text-secondary/70 shrink-0"
              />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
