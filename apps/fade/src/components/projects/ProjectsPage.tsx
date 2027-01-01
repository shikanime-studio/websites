import { Button } from "@astryxdesign/core/Button";
import {
  PageShell,
  StudioFrame,
  StudioPageHeader,
  StudioTogether,
} from "@shikanime-studio/design";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { Needing } from "../attention/Needing";
import { Navbar } from "../navigation/Navbar";
import { TabBar } from "../navigation/TabBar";
import { OpenInvitations } from "../sharing/OpenInvitations";
import { NewProject } from "./NewProject";
import { ProjectList } from "./ProjectList";
import { ProjectsLoading } from "./ProjectsLoading";
import { TakeLink } from "./TakeLink";

/** Where Fade begins: the projects, and making one. */
export function ProjectsPage() {
  const t = useWords();
  const navigate = useNavigate();
  const user = useStudioUser();
  const { new: isCreating = false, link } = useSearch({ from: "/" });
  const setIsCreating = (next: boolean) =>
    void navigate({
      to: "/",
      search: next ? { new: true } : {},
      replace: true,
    });
  const [made, setMade] = useState<string>();

  return (
    <StudioFrame header={<Navbar isHome />} tabs={<TabBar isHome />}>
      <PageShell>
        <StudioPageHeader
          title={t("fade.projects")}
          actions={<NewKey onPress={() => setIsCreating(true)} />}
        />
        {link !== undefined && <TakeLink key={link} link={link} />}
        {/* Before the list: as it closes, it gives the focus back first. */}
        <NewProject
          isOpen={isCreating}
          onClose={() => setIsCreating(false)}
          onMade={({ id }) => setMade(id)}
        />
        <StudioTogether waiting={<ProjectsLoading />}>
          {user && <OpenInvitations />}
          <ProjectList focused={isCreating ? undefined : made} />
        </StudioTogether>
      </PageShell>
    </StudioFrame>
  );
}

function NewKey({ onPress }: { onPress: () => void }) {
  const t = useWords();
  return (
    <Needing of="projects">
      {(off) => (
        <Button
          {...off}
          icon={<Plus className="h-4 w-4" />}
          label={t("project.new")}
          onClick={onPress}
          variant="primary"
        />
      )}
    </Needing>
  );
}
