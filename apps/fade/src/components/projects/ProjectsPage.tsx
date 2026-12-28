import { Button } from "@astryxdesign/core/Button";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  PageShell,
  StudioFrame,
  StudioHeader,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useEffect } from "react";
import { usePlaceLinks } from "../../hooks/workspace/usePlaceLinks";
import { useWords } from "../../i18n/messages";
import { isArrivingAtom } from "../../lib/projects/project-atoms";
import { openPlaceAtom, waitingFolderAtom } from "../../lib/ui-atoms";
import { CompatibilityNotice } from "../compatibility/CompatibilityNotice";
import { AccountMenu } from "../navigation/AccountMenu";
import { BackToPhotos } from "../navigation/BackToPhotos";
import { NewsMenu } from "../navigation/NewsMenu";
import { NewProject } from "./NewProject";
import { OpenShared } from "./OpenShared";
import { ProjectList } from "./ProjectList";

/** Where Fade begins: the projects, and making one. */
export function ProjectsPage() {
  const t = useWords();
  const links = usePlaceLinks();
  const navigate = useNavigate();
  const { new: isCreating = false, shared } = useSearch({ from: "/projects" });
  const setIsArriving = useAtomSet(isArrivingAtom);
  useEffect(() => setIsArriving(false), [setIsArriving]);
  const place = useAtomValue(openPlaceAtom);
  const waiting = useAtomValue(waitingFolderAtom);
  const isOpen = place !== null || waiting !== null;
  const setIsCreating = (next: boolean) =>
    void navigate({
      to: "/projects",
      search: next ? { new: true } : {},
      replace: true,
    });
  const create = () => setIsCreating(true);

  return (
    <StudioFrame
      header={
        <StudioHeader
          actions={<BackToPhotos />}
          brand={{ name: "Fade", href: "/projects", active: true }}
          links={isOpen ? links : []}
          news={<NewsMenu />}
          renderLink={(props) => <RouterLink {...props} />}
          settings="/settings"
          user={<AccountMenu />}
        />
      }
    >
      <PageShell>
        <StudioPageHeader
          title={t("fade.projects")}
          actions={
            <Button
              icon={<Plus className="h-4 w-4" />}
              label={t("project.new")}
              onClick={create}
              variant="primary"
            />
          }
        />
        <CompatibilityNotice />
        {shared !== undefined && <OpenShared key={shared} id={shared} />}
        <ProjectList />
        <NewProject isOpen={isCreating} onClose={() => setIsCreating(false)} />
      </PageShell>
    </StudioFrame>
  );
}
