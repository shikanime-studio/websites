import type { NewShootAsked } from "../../hooks/projects/useNewShoot";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { MostOnShoot } from "@shikanime-studio/fade-sdk/shoot";
import { useWords } from "../../i18n/messages";
import { AddPerson } from "./AddPerson";
import { CharacterField } from "./CharacterField";
import { PersonRow } from "./PersonRow";
import { TaskSelector } from "./TaskSelector";

/** Makes a new project a photoshoot, with its characters and people. */
export function NewShootFields({
  asked,
  isDisabled,
}: {
  readonly asked: NewShootAsked;
  readonly isDisabled: boolean;
}) {
  const t = useWords();
  const { shoot, isOn, whyNot } = asked;
  const isFull = shoot.people.length >= MostOnShoot - 1;
  return (
    <div className="border-border flex flex-col gap-5 border-t pt-5">
      <Switch
        isDisabled={isDisabled || whyNot !== undefined}
        label={t("shoot.switch")}
        labelPosition="start"
        labelSpacing="spread"
        onChange={asked.setIsWanted}
        value={isOn}
        {...(whyNot !== undefined && { disabledMessage: whyNot })}
      />
      {isOn && (
        <>
          <CharacterField
            characters={shoot.characters}
            isDisabled={isDisabled}
            onChange={(characters) => asked.change({ characters })}
          />
          <div className="flex flex-col gap-2">
            <Text type="label">{t("sharing.people")}</Text>
            <ul aria-label={t("sharing.people")} className="flex flex-col">
              <PersonRow
                isDisabled={isDisabled}
                isYou
                name={asked.you}
                task={
                  <TaskSelector
                    isDisabled={isDisabled}
                    label={t("shoot.yourTask")}
                    onChange={(task) => asked.change({ task })}
                    task={shoot.task}
                  />
                }
              />
              {shoot.people.map((person) => (
                <PersonRow
                  key={`${person.task} ${person.email ?? person.name}`}
                  hint={person.email ?? undefined}
                  isDisabled={isDisabled}
                  name={person.name}
                  onRemove={() => asked.remove(person)}
                  task={
                    <Text color="secondary" size="sm">
                      {t(`shoot.${person.task}`)}
                    </Text>
                  }
                />
              ))}
            </ul>
            <AddPerson isDisabled={isDisabled || isFull} onAdd={asked.add} />
          </div>
        </>
      )}
    </div>
  );
}
