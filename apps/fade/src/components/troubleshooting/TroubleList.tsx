import type { Trouble } from "../../lib/troubleshooting/trouble";
import { Button } from "@astryxdesign/core/Button";
import { useLocale } from "@astryxdesign/core/i18n";
import { useAtomSet } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { clearRecordAtom } from "../../lib/troubleshooting/troubleshooting-atoms";
import { TroublePart } from "./TroublePart";

/** Every error as Fade noted it, the last one first. */
export function TroubleList({ troubles }: { troubles: readonly Trouble[] }) {
  const t = useWords();
  const clear = useAtomSet(clearRecordAtom);
  return (
    <TroublePart
      heading="h4"
      title={t("trouble.errors")}
      empty={troubles.length === 0 && t("trouble.errorsNone")}
    >
      <ul className="m-0 flex max-h-64 list-none flex-col gap-2 overflow-y-auto p-0">
        {troubles.map((trouble) => (
          <TroubleRow key={`${trouble.at} ${trouble.text}`} trouble={trouble} />
        ))}
      </ul>
      <Button
        className="self-start"
        label={t("trouble.clear")}
        onClick={() => clear()}
        size="sm"
        variant="ghost"
      />
    </TroublePart>
  );
}

function TroubleRow({ trouble }: { trouble: Trouble }) {
  const t = useWords();
  const locale = useLocale();
  const { at, text, name, said, where, times } = trouble;
  const details = [name, said, where].filter(Boolean).join(": ");
  return (
    <li className="flex flex-col break-words">
      <span>
        <time
          className="text-secondary tabular-nums"
          dateTime={new Date(at).toISOString()}
        >
          {new Date(at).toLocaleTimeString(locale)}
        </time>{" "}
        {text}
        {times > 1 && ` (${t("trouble.times", { count: times })})`}
      </span>
      {details && (
        <span className="text-secondary font-mono text-xs">{details}</span>
      )}
    </li>
  );
}
