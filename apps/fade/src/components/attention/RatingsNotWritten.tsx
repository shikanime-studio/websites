import { Button } from "@astryxdesign/core/Button";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { useAttention } from "@shikanime-studio/foundation/attention";
import { Cause } from "effect";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import {
  allowWritingAtom,
  blockedCountAtom,
  notWrittenAtom,
} from "../../lib/ratings/writing-atoms";

/** More names than this are no help. */
const MostNames = 5;

/** Tells when ratings are only in Fade, where other apps don't find them. */
export function RatingsNotWritten() {
  const t = useWords();
  const why = useWhy();
  const list = new Intl.ListFormat(formattingTag[useLanguage()]);
  const blocked = useAtomValue(blockedCountAtom);
  const allow = useAtomSet(allowWritingAtom);
  const notWritten = [...useAtomValue(notWrittenAtom).values()];
  const names = notWritten.slice(0, MostNames).map(({ name }) => name);
  const last = notWritten.at(-1);

  useAttention(
    blocked === 0
      ? undefined
      : {
          id: "ratings-blocked",
          what: t("rating.blocked", { count: blocked }),
          actions: (
            <Button
              label={t("rating.allow")}
              onClick={() => allow()}
              size="sm"
              variant="secondary"
            />
          ),
        },
  );
  useAttention(
    last && {
      id: "ratings-not-written",
      what: t("rating.notWritten", {
        names: list.format(
          notWritten.length > MostNames ? [...names, "…"] : names,
        ),
      }),
      help: why(Cause.fail(last.error)),
    },
  );
  return null;
}
