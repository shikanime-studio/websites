import type { AddedSkill, WrittenSkill } from "../../lib/ask/skills";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent, LayoutFooter } from "@astryxdesign/core/Layout";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtom } from "@effect/atom-react";
import { Exit } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useSkillProblem } from "../../hooks/ask/useSkillProblem";
import { useWords } from "../../i18n/messages";
import { saveSkillAtom } from "../../lib/ask/skill-atoms";
import { PAGE_POLICY } from "../../lib/config";

interface SkillDialogProps {
  /** The one to change. Without it, a new one is written. */
  skill?: AddedSkill;
  onClose: () => void;
}

const Empty: WrittenSkill = { title: "", description: "", instructions: "" };

/** Where someone writes what the assistant should know how to do. */
export function SkillDialog({ skill, onClose }: SkillDialogProps) {
  const t = useWords();
  const [written, setWritten] = useState<WrittenSkill>(skill ?? Empty);
  const [saving, save] = useAtom(saveSkillAtom, { mode: "promiseExit" });
  const problemOf = useSkillProblem();
  const title = skill
    ? t("skills.edit", { name: skill.title })
    : t("skills.write");
  const isReady = Object.values(written).every((text) => text.trim() !== "");
  const end = async () => {
    const exit = await save({ written, ...(skill && { name: skill.name }) });
    if (Exit.isSuccess(exit)) onClose();
  };
  return (
    <Dialog
      aria-label={title}
      isOpen
      onOpenChange={onClose}
      purpose="form"
      width={560}
    >
      <Layout
        content={
          <LayoutContent>
            <SkillFields onWrite={setWritten} written={written} />
            {AsyncResult.isFailure(saving) && (
              <Banner status="error" title={problemOf(saving.cause)} />
            )}
          </LayoutContent>
        }
        footer={
          <SaveOrNot
            isReady={isReady}
            isSaving={saving.waiting}
            onCancel={onClose}
            onSave={() => void end()}
          />
        }
        header={<DialogHeader onOpenChange={onClose} title={title} />}
      />
    </Dialog>
  );
}

interface SaveOrNotProps {
  isReady: boolean;
  isSaving: boolean;
  onCancel: () => void;
  onSave: () => void;
}

function SaveOrNot({ isReady, isSaving, onCancel, onSave }: SaveOrNotProps) {
  const t = useWords();
  return (
    <LayoutFooter>
      <div className="flex justify-end gap-2">
        <Button
          label={t("skills.cancel")}
          onClick={onCancel}
          variant="secondary"
        />
        <Button
          isDisabled={!isReady}
          isLoading={isSaving}
          label={t("skills.save")}
          onClick={onSave}
          variant="primary"
        />
      </div>
    </LayoutFooter>
  );
}

/** As long as the standard for skills lets them be. */
const Longest = { title: 64, description: 1024 };

interface SkillFieldsProps {
  written: WrittenSkill;
  onWrite: (written: WrittenSkill) => void;
}

function SkillFields({ written, onWrite }: SkillFieldsProps) {
  const t = useWords();
  const { title, description, instructions } = written;
  return (
    <div className="flex flex-col gap-4">
      <TextInput
        hasAutoFocus
        label={t("skills.name")}
        onChange={(text) =>
          onWrite({ ...written, title: text.slice(0, Longest.title) })
        }
        value={title}
        width="100%"
      />
      <TextArea
        label={t("skills.when")}
        maxLength={Longest.description}
        onChange={(text) => onWrite({ ...written, description: text })}
        placeholder={t("skills.whenExample")}
        rows={2}
        value={description}
        width="100%"
      />
      <TextArea
        label={t("skills.how")}
        maxLength={PAGE_POLICY.ask.longestSkill}
        onChange={(text) => onWrite({ ...written, instructions: text })}
        rows={8}
        value={instructions}
        width="100%"
      />
    </div>
  );
}
