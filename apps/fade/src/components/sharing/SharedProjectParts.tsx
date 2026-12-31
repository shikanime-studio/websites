import type { ProjectPage } from "@shikanime-studio/fade-sdk/contract";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { StudioPageHeader } from "@shikanime-studio/design";
import { useSharedAbout } from "../../hooks/sharing/useSharedAbout";
import { useWords } from "../../i18n/messages";
import { EndShared } from "./EndShared";
import { InviteSomeone } from "./InviteSomeone";
import { SharedFiles } from "./SharedFiles";
import { SharedName } from "./SharedName";
import { SharedPeople } from "./SharedPeople";
import { SharedReleases } from "./SharedReleases";

/** The people of a project, its files, and what its owner can change. */
export function SharedProjectParts({
  project,
  folder,
}: {
  readonly project: ProjectPage;
  readonly folder: string | undefined;
}) {
  const t = useWords();
  const about = useSharedAbout();
  return (
    <>
      <StudioPageHeader title={project.name} lede={about(project)} />
      <div className="flex max-w-3xl flex-col gap-6">
        <Card padding={5}>
          <div className="flex flex-col gap-2">
            <Text weight="semibold">{t("sharing.people")}</Text>
            <SharedPeople project={project} />
          </div>
        </Card>
        <Card padding={5}>
          <SharedFiles folder={folder} project={project} />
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
