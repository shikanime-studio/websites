import { StudioExplain } from "@shikanime-studio/design";
import { isMessageKey, useWords } from "../../i18n/messages";

/** What a tool or a panel is for, where there is something to say about it. */
export function Explain({ id, name }: { id: string; name: string }) {
  const t = useWords();
  const key = `explain.${id}`;
  if (!isMessageKey(key)) return null;
  return <StudioExplain label={t("explain", { name })} text={t(key)} />;
}
