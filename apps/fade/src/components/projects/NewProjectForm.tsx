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
import { NewShootFields } from "../photoshoot/NewShootFields";
import { AddPhotos } from "./AddPhotos";
import { PickedList } from "./PickedList";

interface NewProjectFormProps {
  first: Picked | undefined;
  isOfOpen: boolean;
  onClose: () => void;
  onMade: (project: Project) => void;
}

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
              <div
                role="group"
                aria-label={t("photos")}
                className="flex flex-col gap-3"
              >
                <Text type="label">{t("photos")}</Text>
                <PickedList
                  picked={project.picked}
                  isDisabled={project.isCreating}
                  onLeaveOut={project.leaveOut}
                />
                <AddPhotos
                  isDisabled={project.isCreating}
                  onPick={project.add}
                />
                <Text type="supporting">
                  {t(project.shoot.isOn ? "shoot.photosLater" : "add.copies")}
                </Text>
              </div>
              <NewShootFields
                asked={project.shoot}
                isDisabled={project.isCreating}
              />
              {project.error && <Banner status="error" title={project.error} />}
            </div>
          </LayoutContent>
        }
        footer={
          <LayoutFooter>
            <Button
              isDisabled={!project.isReady}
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
