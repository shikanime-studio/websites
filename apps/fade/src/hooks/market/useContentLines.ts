import type { KeptContent } from "@shikanime-studio/fade-sdk/shared-module";
import { isMessageKey, useWords } from "../../i18n/messages";

/** What is in a module, line by line: its code, or a setting on each. */
export function useContentLines(): (content: KeptContent) => readonly string[] {
  const t = useWords();
  const say = (key: string, own: string) => (isMessageKey(key) ? t(key) : own);
  return (content) =>
    content._tag === "effect"
      ? content.source.split("\n")
      : Object.entries(content.modules).flatMap(([module, params]) =>
          Object.entries(params).map(
            ([param, value]) =>
              `${say(`module.${module}`, module)}, ${say(`param.${module}.${param}`, param)}: ${value}`,
          ),
        );
}
