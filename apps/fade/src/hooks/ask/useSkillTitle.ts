import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { ownSkills } from "../../lib/ask/own-skills";
import { addedSkillsAtom } from "../../lib/ask/skills";

/** What people call a skill, by the name that the assistant has for it. */
export function useSkillTitle(): (name: string) => string {
  const t = useWords();
  const added = useAtomValue(addedSkillsAtom);
  return (name) => {
    const own = ownSkills.find(({ skill }) => skill.name === name);
    return (
      added.find((skill) => skill.name === name)?.title ??
      (own ? t(own.title) : name)
    );
  };
}
