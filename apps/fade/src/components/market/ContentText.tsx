import type { KeptContent } from "@shikanime-studio/fade-sdk/shared-module";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { useContentLines } from "../../hooks/market/useContentLines";
import { useWords } from "../../i18n/messages";

/** The code of an effect, or the settings of a preset, to read. */
export function ContentText({ content }: { content: KeptContent }) {
  const t = useWords();
  const linesOf = useContentLines();
  const label = t(
    content._tag === "preset" ? "plugins.settings" : "plugins.code",
  );
  return (
    <Collapsible defaultIsOpen={false} trigger={label}>
      <pre
        aria-label={label}
        className="border-border m-0 max-h-96 overflow-auto border p-3 font-mono text-xs leading-5"
      >
        {linesOf(content).join("\n")}
      </pre>
    </Collapsible>
  );
}
