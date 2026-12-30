import type { ProjectPage } from "../../rpc/contract";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { X } from "lucide-react";
import { useState } from "react";
import { useChange } from "../../hooks/useChange";
import { useProjectRefusals } from "../../hooks/useProjectRefusals";
import { useWords } from "../../i18n/messages";
import { Projects } from "../../lib/atoms";
import { session as studio } from "../../lib/auth-client";
import { Client } from "../../rpc/client";
import { RoleSelector } from "./RoleSelector";

type Person = ProjectPage["people"][number];

/** Who is in the project, who was invited, and what each of them may do. */
export function ProjectPeople({ project }: { project: ProjectPage }) {
  const t = useWords();
  const session = getOrElse(useAtomValue(studio.sessionAtom), () => null);
  const changeRole = useAtomSet(Client.mutation("changeRole"), {
    mode: "promiseExit",
  });
  const remove = useAtomSet(Client.mutation("removePerson"), {
    mode: "promiseExit",
  });
  const cancel = useAtomSet(Client.mutation("cancelInvitation"), {
    mode: "promiseExit",
  });
  const { change, isChanging } = useChange();
  const refusals = useProjectRefusals();
  const [removing, setRemoving] = useState<Person | null>(null);
  const isOwner = project.role === "owner";
  const { id: at, people, invited } = project;

  return (
    <>
      <ul aria-label={t("project.people")} className="flex flex-col">
        {people.map((person) => (
          <li
            key={person.id}
            className="border-border flex flex-wrap items-center gap-3 border-t py-3 first:border-t-0"
          >
            <Avatar name={person.name} src={person.image ?? ""} size="sm" />
            <div className="min-w-0 flex-1 basis-40">
              <Text size="sm" weight="medium" maxLines={1}>
                {person.id === session?.user?.id
                  ? t("project.you", { name: person.name })
                  : person.name}
              </Text>
            </div>
            {person.role === "owner" ? (
              <Text size="sm" color="secondary">
                {t("project.owner")}
              </Text>
            ) : (
              <div className="flex items-center gap-2">
                <RoleSelector
                  label={t("project.roleOf", { name: person.name })}
                  isLabelHidden
                  role={person.role}
                  isDisabled={!isOwner || isChanging}
                  onChange={(role) =>
                    void change(
                      () =>
                        changeRole({
                          payload: { project: at, person: person.id, role },
                          reactivityKeys: Projects,
                        }),
                      refusals,
                    )
                  }
                />
                <StudioIconButton
                  icon={<X size={16} />}
                  label={t("project.removePerson", { name: person.name })}
                  size="sm"
                  variant="ghost"
                  isDisabled={!isOwner || isChanging}
                  onClick={() => setRemoving(person)}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
      {invited.length > 0 ? (
        <ul
          aria-label={t("project.invited")}
          className="border-border flex flex-col border-t"
        >
          {invited.map(({ id, email, role }) => (
            <li
              key={id}
              className="border-border flex items-center gap-3 border-t py-3 first:border-t-0"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <Text size="sm" weight="medium" maxLines={1}>
                  {email}
                </Text>
                <Text size="sm" color="secondary">
                  {t("project.invitedAs", { role: t(`project.${role}`) })}
                </Text>
              </div>
              <StudioIconButton
                icon={<X size={16} />}
                label={t("project.cancel", { email })}
                size="sm"
                variant="ghost"
                isDisabled={isChanging}
                onClick={() =>
                  void change(
                    () =>
                      cancel({
                        payload: { invitation: id },
                        reactivityKeys: Projects,
                      }),
                    refusals,
                  )
                }
              />
            </li>
          ))}
        </ul>
      ) : null}
      <AlertDialog
        isOpen={removing !== null}
        onOpenChange={(isOpen) => (isOpen ? null : setRemoving(null))}
        title={t("project.removePerson", { name: removing?.name ?? "" })}
        description={t("project.removePersonBody")}
        actionLabel={t("project.remove")}
        isActionLoading={isChanging}
        onAction={async () => {
          if (!removing) return;
          await change(
            () =>
              remove({
                payload: { project: at, person: removing.id },
                reactivityKeys: Projects,
              }),
            refusals,
          );
          setRemoving(null);
        }}
      />
    </>
  );
}
