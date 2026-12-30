import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import {
  PageShell,
  StudioFrame,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { Plus, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useWords } from "../../i18n/messages";
import { isArrivingAtom } from "../../lib/projects/project-atoms";
import { BrokenHere } from "../attention/BrokenHere";
import { Navbar } from "../navigation/Navbar";
import { TabBar } from "../navigation/TabBar";
import { NewProject } from "./NewProject";
import { OpenShared } from "./OpenShared";
import { ProjectList } from "./ProjectList";
import { TakeLink } from "./TakeLink";

/** Where Fade begins: the projects, and making one. */
export function ProjectsPage() {
  const t = useWords();
  const navigate = useNavigate();
  const {
    new: isCreating = false,
    link,
    shared,
  } = useSearch({ from: "/projects" });
  const setIsArriving = useAtomSet(isArrivingAtom);
  useEffect(() => setIsArriving(false), [setIsArriving]);
  const setIsCreating = (next: boolean) =>
    void navigate({
      to: "/projects",
      search: next ? { new: true } : {},
      replace: true,
    });
  const create = () => setIsCreating(true);
  const [made, setMade] = useState<string>();

  return (
    <StudioFrame header={<Navbar isHome />} tabs={<TabBar isHome />}>
      <PageShell>
        <StudioPageHeader
          title={t("fade.projects")}
          actions={
            <div className="flex flex-wrap gap-2">
              <Button
                href="/shared"
                icon={<Users className="h-4 w-4" />}
                label={t("sharing.title")}
                variant="secondary"
              />
              <Button
                icon={<Plus className="h-4 w-4" />}
                label={t("project.new")}
                onClick={create}
                variant="primary"
              />
            </div>
          }
        />
        <BrokenHere />
        {link !== undefined && (
          <TakeLink key={link} link={link} shared={shared ?? null} />
        )}
        {link === undefined && shared !== undefined && (
          <OpenShared key={shared} id={shared} />
        )}
        {/* Before the list: as it closes, it gives the focus back first. */}
        <NewProject
          isOpen={isCreating}
          onClose={() => setIsCreating(false)}
          onMade={({ id }) => setMade(id)}
        />
        <ProjectList focused={isCreating ? undefined : made} />
      </PageShell>
    </StudioFrame>
  );
}
