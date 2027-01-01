import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useFilePicker } from "@shikanime-studio/design";
import {
  StudioSetting,
  StudioSettingsGroup,
  StudioSettingsRows,
} from "@shikanime-studio/design/settings";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useSkillProblem } from "../../hooks/ask/useSkillProblem";
import { useWords } from "../../i18n/messages";
import { ownSkills } from "../../lib/ask/own-skills";
import { addSkillFilesAtom } from "../../lib/ask/skill-atoms";
import { addedSkillsAtom } from "../../lib/ask/skills";
import { AddedSkillRow } from "./AddedSkillRow";
import { SkillDialog } from "./SkillDialog";

/** What the assistant can read up on: the skills of Fade, and one's own. */
export function AskSkills() {
  const t = useWords();
  const added = useAtomValue(addedSkillsAtom);
  const isReplaced = (name: string) => added.some((one) => one.name === name);
  return (
    <StudioSettingsGroup hint={t("skills.why")} level={3} title={t("skills")}>
      <div className="mt-2 flex flex-col gap-3">
        <StudioSettingsRows>
          {ownSkills
            .filter(({ skill }) => !isReplaced(skill.name))
            .map(({ title, why, skill }) => (
              <StudioSetting key={skill.name} hint={t(why)} name={t(title)} />
            ))}
          {added.map((skill) => (
            <AddedSkillRow key={skill.name} skill={skill} />
          ))}
        </StudioSettingsRows>
        <AddSkill />
      </div>
    </StudioSettingsGroup>
  );
}

function AddSkill() {
  const t = useWords();
  const [isWriting, setIsWriting] = useState(false);
  const [adding, add] = useAtom(addSkillFilesAtom);
  const problemOf = useSkillProblem();
  const label = t("skills.addFile");
  const { field, pick } = useFilePicker({
    ...{ label, accept: ".md,text/markdown", onPick: add },
  });
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {field}
        <Button
          label={t("skills.write")}
          onClick={() => setIsWriting(true)}
          size="sm"
          variant="secondary"
        />
        <Button
          isLoading={adding.waiting}
          label={label}
          onClick={pick}
          size="sm"
          variant="secondary"
        />
      </div>
      {AsyncResult.isFailure(adding) && (
        <Banner status="error" title={problemOf(adding.cause)} />
      )}
      {isWriting && <SkillDialog onClose={() => setIsWriting(false)} />}
    </div>
  );
}
