import { Button } from "@astryxdesign/core/Button";
import { useShareSheet } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { copyLabel } from "@shikanime-studio/foundation/sending/words";
import { useCopy } from "@shikanime-studio/foundation/use-copy";
import { Check, Share } from "lucide-react";
import { useWords } from "../../i18n/messages";

/** Sends the page that is open through the phone's sheet, or copies its link. */
export function ShareLink({ path, title }: { path: string; title: string }) {
  const t = useWords();
  const { share: shareWord } = useStudioWords();
  const share = useShareSheet();
  const { state, copy } = useCopy();
  const url = () => new URL(path, window.location.origin).href;
  return share ? (
    <Button
      clickAction={() => share({ title, url: url() })}
      icon={<Share aria-hidden className="h-4 w-4" />}
      label={shareWord}
      variant="secondary"
    />
  ) : (
    <Button
      icon={
        state._tag === "Copied" ? (
          <Check aria-hidden className="h-4 w-4" />
        ) : (
          <Share aria-hidden className="h-4 w-4" />
        )
      }
      label={t(copyLabel[state._tag])}
      onClick={() => copy(url())}
      variant="secondary"
    />
  );
}
