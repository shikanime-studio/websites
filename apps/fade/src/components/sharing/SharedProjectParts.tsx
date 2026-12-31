import type { ProjectPage } from "@shikanime-studio/fade-sdk/contract";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { StudioPageHeader } from "@shikanime-studio/design";
import { useSharedAbout } from "../../hooks/sharing/useSharedAbout";
import { useWords } from "../../i18n/messages";
import { TRANSFERT_SITE } from "../../lib/config";
import { ShootSection } from "../photoshoot/ShootSection";
import { EndShared } from "./EndShared";
import { InviteSomeone } from "./InviteSomeone";
import { SharedName } from "./SharedName";
import { SharedPeople } from "./SharedPeople";
import { SharedReleases } from "./SharedReleases";

/** The people of a project, its files, and what its owner can change. */
export function SharedProjectParts({ project }: { project: ProjectPage }) {
  const t = useWords();
  const about = useSharedAbout();
  return (
    <>
      <StudioPageHeader title={project.name} lede={about(project)} />
      <div className="flex max-w-3xl flex-col gap-6">
        {project.shoot && (
          <Card padding={5}>
            <ShootSection project={project} shoot={project.shoot} />
          </Card>
        )}
        <Card padding={5}>
          <div className="flex flex-col gap-2">
            <Text weight="semibold">{t("sharing.people")}</Text>
            <SharedPeople project={project} />
          </div>
        </Card>
        <Card padding={5}>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <Text weight="semibold">{t("sharing.files")}</Text>
              <Text size="sm" color="secondary">
                {t("sharing.filesHint")}
              </Text>
            </div>
            <Button
              href={`/?shared=${project.id}`}
              label={t("sharing.openPhotos")}
              variant="primary"
            />
            <Button
              href={`${TRANSFERT_SITE}/projects/${project.id}`}
              label={t("sharing.openFiles")}
              variant="secondary"
            />
          </div>
        </Card>
        <Card padding={5}>
          <div className="flex flex-col gap-3">
            <Text weight="semibold">{t("sharing.releases")}</Text>
            <SharedReleases releases={project.releases} />
          </div>
        </Card>
        <Card padding={5}>
          <InviteSomeone
            project={project.id}
            isOwner={project.role === "owner"}
          />
        </Card>
        <Card padding={5}>
          <SharedName project={project} />
        </Card>
        <EndShared project={project} />
      </div>
    </>
  );
}
