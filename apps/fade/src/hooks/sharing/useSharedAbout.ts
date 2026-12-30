import type { Project } from "@shikanime-studio/app/access/projects";
import { useWords } from "../../i18n/messages";

/** Whose project it is, and what who looks may do in it. */
export function useSharedAbout() {
  const t = useWords();
  return ({ owner, role }: Pick<Project, "owner" | "role">) =>
    role === "owner"
      ? t("sharing.owner")
      : `${t("sharing.ofOwner", { name: owner.name })} · ${t(`sharing.${role}`)}`;
}
