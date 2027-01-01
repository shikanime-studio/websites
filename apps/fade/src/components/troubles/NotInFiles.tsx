import { Button } from "@astryxdesign/core/Button";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { Cause } from "effect";
import { useTrouble } from "../../hooks/troubles/useTrouble";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import {
  allowWritingAtom,
  blockedCountAtom,
  notInFilesAtom,
} from "../../lib/photos/not-in-files-atoms";

/** More names than this are no help. */
const MostNames = 5;

/** Tells when edits and ratings are only in Fade, and not with the photos. */
export function NotInFiles() {
  const t = useWords();
  const why = useWhy();
  const list = new Intl.ListFormat(formattingTag[useLanguage()]);
  const blocked = useAtomValue(blockedCountAtom);
  const [allowing, allow] = useAtom(allowWritingAtom);
  const notWritten = useAtomValue(notInFilesAtom);
  const names = notWritten.slice(0, MostNames).map(({ name }) => name);
  const last = notWritten.at(-1);

  useTrouble(
    blocked === 0
      ? undefined
      : {
          id: "files-blocked",
          label: t("problem.files"),
          spot: "photos",
          what: t("files.blocked", { count: blocked }),
          actions: (
            <Button
              isLoading={allowing.waiting}
              label={t("files.allow")}
              onClick={() => allow()}
              size="sm"
              variant="secondary"
            />
          ),
        },
  );
  useTrouble(
    last && {
      id: "files-not-written",
      label: t("problem.files"),
      spot: "photos",
      what: t("files.notWritten", {
        names: list.format(
          notWritten.length > MostNames ? [...names, "…"] : names,
        ),
      }),
      help: why(Cause.fail(last.error)),
    },
  );
  return null;
}
