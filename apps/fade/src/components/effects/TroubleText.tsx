import type { Trouble } from "../../lib/effects/own-effects";
import { useWords } from "../../i18n/messages";

/** What went wrong with an effect, in words. */
export function TroubleText({
  trouble: { kind, message },
}: {
  trouble: Trouble;
}) {
  const t = useWords();
  return (
    <span className="text-sm wrap-anywhere whitespace-pre-wrap">
      {t(`effects.trouble.${kind}`, { said: message })}
    </span>
  );
}
