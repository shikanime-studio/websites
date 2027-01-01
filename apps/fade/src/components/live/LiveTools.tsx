import type { LiveModule } from "../../lib/live/live-modules";
import { Text } from "@astryxdesign/core/Text";
import { useWords } from "../../i18n/messages";

/** What an assistant can have a module do, in the words of the module. */
export function LiveTools({ live }: { live: LiveModule }) {
  const t = useWords();
  const { tools = [] } = live.declaration;
  if (tools.length === 0) return null;
  return (
    <div className="flex flex-col gap-1">
      <Text type="supporting">{t("live.tools")}</Text>
      <ul className="m-0 flex list-disc flex-col gap-1 ps-5">
        {tools.map(({ name, hint }) => (
          <li key={name} className="break-words">
            <Text type="supporting">{hint}</Text>
          </li>
        ))}
      </ul>
    </div>
  );
}
