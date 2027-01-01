import { Cause, Option } from "effect";
import { useWords } from "../../i18n/messages";
import { NotASkill } from "../../lib/ask/skills";
import { PAGE_POLICY } from "../../lib/config";

/** What to say when a skill can't be added. */
export function useSkillProblem(): (cause: Cause.Cause<unknown>) => string {
  const t = useWords();
  return (cause) => {
    const failure = Option.getOrNull(Cause.findErrorOption(cause));
    const reason = failure instanceof NotASkill ? failure.reason : "unreadable";
    return t(`skills.${reason}`, { count: PAGE_POLICY.ask.mostSkills });
  };
}
