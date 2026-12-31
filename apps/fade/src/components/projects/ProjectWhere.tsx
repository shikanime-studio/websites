import type { LucideIcon } from "lucide-react";
import type { MessageKey } from "../../i18n/messages";
import type {
  ProjectEntry,
  Whereabouts,
} from "../../lib/projects/project-entries";
import { AvatarGroup } from "@astryxdesign/core/AvatarGroup";
import { StudioAvatar } from "@shikanime-studio/design";
import { Cloud, HardDrive, Laptop } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { whereIs } from "../../lib/projects/project-entries";

const places: Record<
  Whereabouts,
  { readonly Icon: LucideIcon; readonly label: MessageKey }
> = {
  synced: { Icon: Cloud, label: "project.synced" },
  drive: { Icon: Cloud, label: "project.inDrive" },
  device: { Icon: Laptop, label: "project.onDevice" },
  here: { Icon: HardDrive, label: "project.here" },
};

/** Where the photos of a project are, and who else sees them. */
export function ProjectWhere({ project }: { project: ProjectEntry }) {
  const t = useWords();
  const { Icon, label } = places[whereIs(project)];
  const people = project.online?.people ?? [];
  return (
    <div className="text-secondary mt-1 flex h-6 items-center gap-2 text-sm">
      <Icon aria-hidden className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate">{t(label)}</span>
      {people.length > 1 && (
        <AvatarGroup size="xsm">
          {people.map(({ id, name, image }) => (
            <StudioAvatar key={id} name={name} src={image} />
          ))}
        </AvatarGroup>
      )}
    </div>
  );
}
