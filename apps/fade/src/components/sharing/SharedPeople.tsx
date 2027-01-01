import type { ProjectPage } from "@shikanime-studio/fade-sdk/contract";
import type { GivenRole } from "@shikanime-studio/fade-sdk/roles";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Text } from "@astryxdesign/core/Text";
import { StudioAvatar, StudioIconButton } from "@shikanime-studio/design";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { X } from "lucide-react";
import { useState } from "react";
import { usePeopleChanges } from "../../hooks/sharing/usePeopleChanges";
import { useWords } from "../../i18n/messages";
import { InvitedPeople } from "./InvitedPeople";
import { RoleSelector } from "./RoleSelector";

type Person = ProjectPage["people"][number];

/** Who is in the project, who was invited, and what each of them may do. */
export function SharedPeople({ project }: { project: ProjectPage }) {
  const t = useWords();
  const { people, invited, you, role } = project;
  const changes = usePeopleChanges(project.id);
  const [removing, setRemoving] = useState<Person | null>(null);
  return (
    <>
      <ul aria-label={t("sharing.people")} className="flex flex-col">
        {people.map((person) => (
          <PersonRow
            key={person.id}
            person={person}
            isYou={person.id === you}
            isDisabled={role !== "owner" || changes.isChanging}
            isChanging={changes.changing === person.id}
            onRole={(next) => void changes.changeRole(person.id, next)}
            onRemove={() => setRemoving(person)}
          />
        ))}
      </ul>
      {invited.length > 0 && (
        <InvitedPeople
          invited={invited}
          changing={changes.changing}
          isDisabled={changes.isChanging}
          onCancel={(id) => void changes.cancelInvitation(id)}
        />
      )}
      <AlertDialog
        isOpen={removing !== null}
        onOpenChange={(isOpen) => (isOpen ? null : setRemoving(null))}
        title={t("sharing.removePerson", { name: removing?.name ?? "" })}
        description={t("sharing.removePersonBody")}
        actionLabel={t("sharing.remove")}
        isActionLoading={changes.isChanging}
        onAction={async () => {
          if (!removing) return;
          await changes.removePerson(removing.id);
          setRemoving(null);
        }}
      />
    </>
  );
}

interface PersonRowProps {
  person: Person;
  isYou: boolean;
  isDisabled: boolean;
  /** Whether something of them is being changed now. */
  isChanging: boolean;
  onRole: (role: GivenRole) => void;
  onRemove: () => void;
}

function PersonRow({ isYou, ...row }: PersonRowProps) {
  const t = useWords();
  const { name, image, role } = row.person;
  return (
    <li className="border-border flex flex-wrap items-center gap-3 border-t py-3 first:border-t-0">
      <StudioAvatar name={name} src={image} size="sm" />
      <div className="min-w-0 flex-1 basis-40">
        <Text size="sm" weight="medium" maxLines={1}>
          {isYou ? t("sharing.you", { name }) : name}
        </Text>
      </div>
      {role === "owner" ? (
        <Text size="sm" color="secondary">
          {t("sharing.owner")}
        </Text>
      ) : (
        <PersonKeys {...row} role={role} />
      )}
    </li>
  );
}

function PersonKeys({
  person: { name },
  role,
  isChanging,
  isDisabled,
  onRole,
  onRemove,
}: Omit<PersonRowProps, "isYou"> & { role: GivenRole }) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  return (
    <div className="flex items-center gap-2">
      <RoleSelector
        label={t("sharing.roleOf", { name })}
        isLabelHidden
        role={role}
        isDisabled={isDisabled || onlineOnly.isDisabled === true}
        isLoading={isChanging}
        onChange={onRole}
      />
      <StudioIconButton
        icon={<X size={16} />}
        label={t("sharing.removePerson", { name })}
        size="sm"
        variant="ghost"
        isDisabled={isDisabled}
        {...onlineOnly}
        onClick={onRemove}
      />
    </div>
  );
}
