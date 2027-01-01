import type { Project } from "../../lib/projects/projects";
import { Button } from "@astryxdesign/core/Button";
import { useOpenProject } from "../../hooks/projects/useOpenProject";
import { useWords } from "../../i18n/messages";

/** The way to a project that was made while another one is open. */
export function OpenMade({ project }: { readonly project: Project }) {
  const t = useWords();
  const { open, isOpening } = useOpenProject(project);
  return (
    <Button
      isLoading={isOpening}
      label={t("project.openMade")}
      onClick={() => void open()}
      size="sm"
      variant="secondary"
    />
  );
}
