import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSuspense } from "@effect/atom-react";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { useSharedAbout } from "../../hooks/sharing/useSharedAbout";
import { useWords } from "../../i18n/messages";
import { projectsAtom } from "../../lib/sharing/sharing-atoms";

/** Each shared project, which leads to its people. */
export function SharedProjectList() {
  const t = useWords();
  const about = useSharedAbout();
  const projects = useAtomSuspense(projectsAtom).value;
  if (projects.length === 0) {
    return (
      <EmptyState
        title={t("sharing.none")}
        description={t("sharing.noneHint")}
      />
    );
  }
  return (
    <Card padding={0}>
      <ul aria-label={t("sharing.title")} className="flex flex-col">
        {projects.map((project) => (
          <li
            key={project.id}
            className="border-border border-t first:border-t-0"
          >
            <Link
              to="/shared/$project"
              params={{ project: project.id }}
              className="hover:bg-surface focus-visible:ring-primary flex items-center gap-3 px-4 py-3 transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <Text size="sm" weight="semibold" maxLines={1}>
                  {project.name}
                </Text>
                <Text size="sm" color="secondary" maxLines={1}>
                  {about(project)}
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
