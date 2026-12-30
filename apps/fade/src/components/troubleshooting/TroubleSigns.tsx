import type { Sign } from "../../lib/troubleshooting/signs";
import { Button } from "@astryxdesign/core/Button";
import { useLocale } from "@astryxdesign/core/i18n";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { TroubleText, WarningIcon } from "@shikanime-studio/design";
import { CircleCheck } from "lucide-react";
import { useId } from "react";
import { useWords } from "../../i18n/messages";
import { remedyOf } from "../../lib/troubleshooting/signs";
import {
  clearRecordAtom,
  signsAtom,
} from "../../lib/troubleshooting/troubleshooting-atoms";

/** Whether anything is wrong, and what helps, before all else. */
export function TroubleSigns() {
  const t = useWords();
  const id = useId();
  const signs = useAtomValue(signsAtom);
  const clear = useAtomSet(clearRecordAtom);
  const isFine = signs.length === 0;
  // What still runs stays, whatever is cleared.
  const canClear = signs.some(({ kind }) => kind !== "stuck");
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {isFine && (
          <CircleCheck
            aria-hidden
            className="h-5 w-5 shrink-0 text-(--color-icon-green)"
          />
        )}
        <h3 id={id} className="m-0 flex-1 text-base font-semibold">
          {isFine
            ? t("trouble.fine")
            : t("trouble.attention", { count: signs.length })}
        </h3>
        {canClear && (
          <Button
            label={t("trouble.dismiss")}
            onClick={() => clear()}
            size="sm"
            variant="ghost"
          />
        )}
      </div>
      {!isFine && (
        <ul className="m-0 flex list-none flex-col gap-4 p-0">
          {signs.map((sign) => (
            <SignRow key={sign.kind} sign={sign} />
          ))}
        </ul>
      )}
    </section>
  );
}

function SignRow({ sign }: { sign: Sign }) {
  const t = useWords();
  const when = useWhen();
  return (
    <li className="grid grid-cols-[auto_1fr] gap-3">
      <span className="mt-1">
        <WarningIcon />
      </span>
      <TroubleText
        what={t(`trouble.${sign.kind}`)}
        help={[when(sign), t(`trouble.${sign.kind}Why`)]
          .filter(Boolean)
          .join(" ")}
        actions={
          remedyOf(sign) === "reload" && (
            <Button
              label={t("trouble.reload")}
              onClick={() => location.reload()}
              size="sm"
              variant="secondary"
            />
          )
        }
      />
    </li>
  );
}

/** When it was, in the words of its place. A drag that was slow has none. */
function useWhen(): (sign: Sign) => string | undefined {
  const t = useWords();
  const locale = useLocale();
  const clock = (at: number) =>
    new Date(at).toLocaleTimeString(locale, { timeStyle: "short" });
  return (sign) => {
    if ("since" in sign) return t("trouble.since", { time: clock(sign.since) });
    if (!("at" in sign)) return undefined;
    const { at, times } = sign;
    return times > 1
      ? t("trouble.timesAt", { count: times, time: clock(at) })
      : t("trouble.at", { time: clock(at) });
  };
}
