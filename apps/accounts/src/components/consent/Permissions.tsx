import { Text } from "@astryxdesign/core/Text";
import { Check } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { scopeWords } from "../../lib/scopes";

/** What the app asks for, in words where there are some. */
export function Permissions({ scope }: { scope: string }) {
  const t = useWords();
  const scopes = scope.split(" ").filter(Boolean);
  if (scopes.length === 0) return null;
  return (
    <ul className="bg-body flex w-full flex-col gap-2 p-4 text-left">
      {scopes.map((value) => {
        const words = scopeWords(value);
        return (
          <li key={value} className="flex items-start gap-2.5">
            <Check
              size={16}
              aria-hidden
              className="text-accent mt-0.5 shrink-0"
            />
            <Text size="sm">{words ? t(words) : value}</Text>
          </li>
        );
      })}
    </ul>
  );
}
