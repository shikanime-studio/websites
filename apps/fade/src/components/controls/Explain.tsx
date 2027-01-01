import { StudioExplain } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { guideOf } from "../../lib/guide/guide-pages";

/** The way to the guide of a tool or a panel, where there is more to say. */
export function Explain({ id, name }: { id: string; name: string }) {
  const t = useWords();
  const href = guideOf(id);
  return href === undefined ? null : (
    <StudioExplain href={href} label={t("explain", { name })} />
  );
}
