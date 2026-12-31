import type { ProjectPage } from "@shikanime-studio/fade-sdk/contract";
import type { Shoot } from "@shikanime-studio/fade-sdk/shoot";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet } from "@effect/atom-react";
import { useChange } from "../../hooks/sharing/useChange";
import { useWords } from "../../i18n/messages";
import { Projects } from "../../lib/sharing/sharing-atoms";
import { Client } from "../../rpc/client";
import { AddPerson } from "./AddPerson";
import { CharacterField } from "./CharacterField";
import { PersonRow } from "./PersonRow";

const mode = { mode: "promiseExit" } as const;

/** The photoshoot that a project is. Its owner changes it, and all see it. */
export function ShootSection({
  project: { id: project, role, you },
  shoot,
}: {
  readonly project: Pick<ProjectPage, "id" | "role" | "you">;
  readonly shoot: Shoot;
}) {
  const t = useWords();
  const setCharacters = useAtomSet(Client.mutation("setCharacters"), mode);
  const add = useAtomSet(Client.mutation("addToShoot"), mode);
  const remove = useAtomSet(Client.mutation("removeFromShoot"), mode);
  const { change, isChanging } = useChange();
  const isOff = role !== "owner" || isChanging;
  const reactivityKeys = Projects;
  return (
    <div className="flex flex-col gap-4">
      <Text weight="semibold">{t("shoot")}</Text>
      <CharacterField
        characters={shoot.characters}
        isDisabled={isOff}
        onChange={(characters) =>
          void change(() =>
            setCharacters({ payload: { project, characters }, reactivityKeys }),
          )
        }
      />
      <ul aria-label={t("shoot.people")} className="flex flex-col">
        {shoot.people.map(({ id, name, task, person }) => (
          <PersonRow
            key={id}
            isDisabled={isOff}
            isYou={person === you}
            name={name}
            onRemove={() =>
              void change(() =>
                remove({ payload: { project, person: id }, reactivityKeys }),
              )
            }
            task={
              <Text color="secondary" size="sm">
                {t(`shoot.${task}`)}
              </Text>
            }
          />
        ))}
      </ul>
      <AddPerson
        isAdding={isChanging}
        isDisabled={role !== "owner"}
        onAdd={(person) =>
          change(() => add({ payload: { project, person }, reactivityKeys }), {
            TooMany: "sharing.tooMany",
          })
        }
      />
      {role !== "owner" && (
        <Text color="secondary" size="sm">
          {t("sharing.ownerOnly")}
        </Text>
      )}
    </div>
  );
}
