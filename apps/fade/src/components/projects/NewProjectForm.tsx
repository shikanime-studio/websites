import type { Picked } from "../../lib/projects/project-atoms";
import type { Project } from "../../lib/projects/projects";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent, LayoutFooter } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useNewProject } from "../../hooks/projects/useNewProject";
import { useWords } from "../../i18n/messages";
import { isCamera } from "../../lib/projects/project-atoms";
import { ShootIntoIt } from "../camera/ShootIntoIt";
import { AddPhotos } from "./AddPhotos";
import { PickedList } from "./PickedList";

interface NewProjectFormProps {
  first: Picked | undefined;
  isOfOpen: boolean;
  onClose: () => void;
  onMade: (project: Project) => void;
}

type NewProject = ReturnType<typeof useNewProject>;

/** The name of a project and its photos. */
export function NewProjectForm({ onClose, ...asked }: NewProjectFormProps) {
  const t = useWords();
  const project = useNewProject(asked);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void project.submit();
      }}
    >
      <Layout
        header={
          <DialogHeader
            title={t("project.new")}
            onOpenChange={(open) => (open ? null : onClose())}
          />
        }
        content={
          <LayoutContent>
            <div className="flex flex-col gap-5">
              <TextInput
                label={t("project.name")}
                onChange={project.setName}
                placeholder={project.suggested || t("project.nameHint")}
                value={project.name}
                width="100%"
              />
              <ProjectPhotos project={project} />
              {project.error && <Banner status="error" title={project.error} />}
            </div>
          </LayoutContent>
        }
        footer={
          <LayoutFooter>
            <Button
              isDisabled={project.picked.length === 0}
              isLoading={project.isCreating}
              label={t("project.create")}
              type="submit"
              variant="primary"
            />
          </LayoutFooter>
        }
      />
    </form>
  );
}

function ProjectPhotos({
  project: { picked, isCreating, leaveOut, add },
}: {
  project: NewProject;
}) {
  const t = useWords();
  return (
    <div role="group" aria-label={t("photos")} className="flex flex-col gap-3">
      <Text type="label">{t("photos")}</Text>
      <PickedList
        picked={picked}
        isDisabled={isCreating}
        onLeaveOut={leaveOut}
      />
      <div className="flex flex-wrap gap-2">
        <AddPhotos isDisabled={isCreating} onPick={add} />
        <ShootIntoIt
          isDisabled={isCreating || picked.some(isCamera)}
          onPick={add}
        />
      </div>
      <Text type="supporting">{t("add.copies")}</Text>
    </div>
  );
}
