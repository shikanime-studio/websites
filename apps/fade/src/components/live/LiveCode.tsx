import { Collapsible } from "@astryxdesign/core/Collapsible";
import { useWords } from "../../i18n/messages";

/** The code of a module, to read. */
export function LiveCode({ source }: { source: string }) {
  const t = useWords();
  return (
    <Collapsible defaultIsOpen={false} trigger={t("plugins.code")}>
      <pre
        aria-label={t("plugins.code")}
        className="border-border m-0 max-h-96 overflow-auto border p-3 font-mono text-xs leading-5"
      >
        {source}
      </pre>
    </Collapsible>
  );
}
