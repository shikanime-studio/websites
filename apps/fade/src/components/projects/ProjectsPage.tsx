import {
  PageShell,
  StudioFrame,
  StudioPageHeader,
  StudioTogether,
} from "@shikanime-studio/design";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { useNavigate, useRouter, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useNewProject } from "../../hooks/projects/useNewProject";
import { useOpenProjects } from "../../hooks/projects/useOpenProject";
import { useWords } from "../../i18n/messages";
import { OpenDesks } from "../desks/OpenDesks";
import { Navbar } from "../navigation/Navbar";
import { TabBar } from "../navigation/TabBar";
import { OpenInvitations } from "../sharing/OpenInvitations";
import { NewProject } from "./NewProject";
import { ProjectList } from "./ProjectList";
import { ProjectsLoading } from "./ProjectsLoading";
import { TakeLink } from "./TakeLink";

/**
 * Whether the menu for a new project is open. An address can open it, and
 * forgets that at once, so that going back does not open it again.
 */
function useAskedFor() {
  const navigate = useNavigate();
  const { new: isAsked = false, link } = useSearch({ from: "/" });
  const [wasAsked, setWasAsked] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  if (isAsked !== wasAsked) {
    setWasAsked(isAsked);
    if (isAsked) setIsOpen(true);
  }
  useEffect(() => {
    if (!isAsked) return;
    void navigate({ to: "/", search: link ? { link } : {}, replace: true });
  }, [isAsked, link, navigate]);
  return [isOpen, setIsOpen] as const;
}

/** Where Fade begins: the projects, and making one. */
export function ProjectsPage() {
  const t = useWords();
  const router = useRouter();
  const user = useStudioUser();
  const { link } = useSearch({ from: "/" });
  const [isCreating, setIsCreating] = useAskedFor();
  const { open, isOpening } = useOpenProjects();
  const { make, isMaking } = useNewProject({
    // Who went to another page meanwhile stays there.
    onMade: (project) => {
      if (router.state.location.pathname === "/") void open(project);
    },
  });

  return (
    <StudioFrame header={<Navbar isHome />} tabs={<TabBar isHome />}>
      <PageShell>
        <StudioPageHeader
          title={t("fade.projects")}
          actions={
            <NewProject
              isMaking={isMaking || isOpening}
              isOpen={isCreating}
              onOpenChange={setIsCreating}
              onPick={(picked) => void make(picked)}
            />
          }
        />
        {link !== undefined && <TakeLink key={link} link={link} />}
        <StudioTogether waiting={<ProjectsLoading />}>
          {user && <OpenInvitations />}
          <OpenDesks />
          <ProjectList />
        </StudioTogether>
      </PageShell>
    </StudioFrame>
  );
}
