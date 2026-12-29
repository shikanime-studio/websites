import { useWords } from "../../i18n/messages";
import { Panel } from "../pages/Panel";

/** What the sortie is about, if someone wrote it down. */
export function Brief({ text }: { text: string | null }) {
  const t = useWords();
  return text ? (
    <Panel label={t("detail.brief")}>
      <p className="whitespace-pre-wrap">{text}</p>
    </Panel>
  ) : null;
}
