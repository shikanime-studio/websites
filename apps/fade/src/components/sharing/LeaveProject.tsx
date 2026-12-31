import type { Project } from "../../lib/projects/projects";
import { Button } from "@astryxdesign/core/Button";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { DeleteProject } from "../projects/DeleteProject";

/** The way out of a project of someone else. */
export function LeaveProject({ project }: { project: Project }) {
  const t = useWords();
  const navigate = useNavigate();
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <Button
        label={t("sharing.leave")}
        onClick={() => setIsAsking(true)}
        size="sm"
        variant="secondary"
      />
      <DeleteProject
        isOpen={isAsking}
        onClose={() => setIsAsking(false)}
        onDone={() => void navigate({ to: "/", replace: true })}
        project={project}
        standing="guest"
      />
    </>
  );
}
