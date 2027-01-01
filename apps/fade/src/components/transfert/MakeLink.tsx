import { useAtomValue } from "@effect/atom-react";
import { noDraft } from "@shikanime-studio/foundation/sending/draft";
import { EmailOutcomes } from "@shikanime-studio/foundation/sending/email-outcomes";
import { LinkReady } from "@shikanime-studio/foundation/sending/link-ready";
import { SendingFiles } from "@shikanime-studio/foundation/sending/sending-files";
import { MAX_TITLE_LENGTH } from "@shikanime-studio/transfert-sdk/details";
import { useState } from "react";
import { useLinkFailure } from "../../hooks/transfert/useLinkFailure";
import { useMakeLink } from "../../hooks/transfert/useMakeLink";
import { useWords } from "../../i18n/messages";
import { Making } from "../../lib/transfert/making";
import { openPlaceAtom } from "../../lib/ui-atoms";
import { DescribeLink } from "./DescribeLink";

/** From the chosen photos to a link, which is there to copy at the end. */
export function MakeLink({
  count,
  onClose,
}: {
  count: number;
  onClose: () => void;
}) {
  const t = useWords();
  const why = useLinkFailure();
  const place = useAtomValue(openPlaceAtom);
  const [draft, setDraft] = useState(() => ({
    ...noDraft,
    title: (place?.name ?? "").slice(0, MAX_TITLE_LENGTH),
  }));
  const { making, makeLink, stop, emailAgain } = useMakeLink(count);
  return Making.$match(making, {
    Writing: ({ cause }) => (
      <DescribeLink
        draft={draft}
        onDraft={setDraft}
        onMake={() => void makeLink(draft)}
        why={cause && why(cause)}
      />
    ),
    Working: ({ step }) => (
      <SendingFiles count={count} onStop={stop} step={step} />
    ),
    Ready: ({ link: { id, url, hasPassword, recipients } }) => (
      <div className="flex flex-col gap-4">
        <LinkReady
          again={t("transfert.done")}
          hasPassword={hasPassword}
          onAgain={onClose}
          url={url}
        />
        <EmailOutcomes
          onAgain={(to) => emailAgain(id, to)}
          recipients={recipients}
        />
      </div>
    ),
  });
}
