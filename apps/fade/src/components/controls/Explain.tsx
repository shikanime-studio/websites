import { StudioExplain } from "@shikanime-studio/design";
import { isMessageKey, useWords } from "../../i18n/messages";
import { explainedBy } from "../../lib/workspace/joined-tools";

/**
 * What a tool or a panel is for, where there is something to say about it. One
 * that sets several modules has the first line of each, which says what it does.
 */
export function Explain({ id, name }: { id: string; name: string }) {
  const t = useWords();
  const said = explainedBy(id).flatMap((part) => {
    const key = `explain.${part}`;
    return isMessageKey(key) ? [t(key)] : [];
  });
  if (said.length === 0) return null;
  const text =
    said.length === 1
      ? said.join("")
      : said.map((one) => one.split("\n", 1).join("")).join("\n");
  return <StudioExplain label={t("explain", { name })} text={text} />;
}
