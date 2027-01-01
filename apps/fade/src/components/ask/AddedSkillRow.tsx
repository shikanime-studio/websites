import type { AddedSkill } from "../../lib/ask/skills";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { useAtomSet } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { StudioSetting } from "@shikanime-studio/design/settings";
import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { deleteSkillAtom } from "../../lib/ask/skill-atoms";
import { SkillDialog } from "./SkillDialog";

/** A skill that the person added, to change or to delete. */
export function AddedSkillRow({ skill }: { skill: AddedSkill }) {
  const t = useWords();
  const remove = useAtomSet(deleteSkillAtom);
  const [open, setOpen] = useState<"change" | "delete" | null>(null);
  const { title: name } = skill;
  return (
    <StudioSetting
      hint={
        skill.madeBy
          ? `${t("offer.madeBy")} ${skill.description}`
          : skill.description
      }
      name={name}
    >
      <div className="flex">
        <StudioIconButton
          icon={<Pencil aria-hidden className="h-4 w-4" />}
          label={t("skills.edit", { name })}
          onClick={() => setOpen("change")}
          size="sm"
          variant="ghost"
        />
        <StudioIconButton
          icon={<Trash2 aria-hidden className="h-4 w-4" />}
          label={t("skills.delete", { name })}
          onClick={() => setOpen("delete")}
          size="sm"
          variant="ghost"
        />
      </div>
      {open === "change" && (
        <SkillDialog skill={skill} onClose={() => setOpen(null)} />
      )}
      <AlertDialog
        actionLabel={t("skills.delete", { name })}
        description={t("skills.deleteWhy")}
        isOpen={open === "delete"}
        onAction={() => remove(skill.name)}
        onOpenChange={(isOpen) => setOpen(isOpen ? "delete" : null)}
        title={t("skills.deleteTitle", { name })}
      />
    </StudioSetting>
  );
}
