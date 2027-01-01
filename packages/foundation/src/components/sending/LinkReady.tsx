import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useShareSheet } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { copyLabel, useSendingWords } from "../../sending/words";
import { useCopy } from "../../use-copy";

/** The ways to pass a link on: the phone's own, where it has one, and a copy. */
function PassOn({ name, url }: { name: string; url: string }) {
  const t = useSendingWords();
  const { share: shareWord } = useStudioWords();
  const { state, copy } = useCopy();
  const share = useShareSheet();
  return (
    <>
      {share ? (
        <Button
          clickAction={() => share({ title: name, url })}
          label={shareWord}
          variant="primary"
          width="100%"
        />
      ) : null}
      <Button
        onClick={() => copy(url)}
        label={t(copyLabel[state._tag])}
        variant={share ? "secondary" : "primary"}
        width="100%"
      />
    </>
  );
}

/** A new link, to share from a phone or to copy. */
export function LinkReady({
  url,
  name = "Transfert",
  hasPassword = false,
  hint,
  again,
  onAgain,
}: {
  /** The whole address. */
  url: string;
  /** What a phone calls it when it is shared. */
  name?: string;
  hasPassword?: boolean;
  /** What the link does, when it is not one to download from. */
  hint?: string;
  /** What the other button says. */
  again: string;
  onAgain: () => void;
}) {
  const t = useSendingWords();
  return (
    <div className="flex flex-col gap-3">
      <h2 className="studio-heading text-xl">{t("link.ready")}</h2>
      <code className="bg-surface border-border w-full border px-3 py-2 font-mono text-sm break-all">
        {url}
      </code>
      <PassOn name={name} url={url} />
      <Button
        clickAction={onAgain}
        label={again}
        variant="secondary"
        width="100%"
      />
      <Text color="secondary" size="sm">
        {hint ?? t(hasPassword ? "link.hintPassword" : "link.hint")}
      </Text>
    </div>
  );
}
