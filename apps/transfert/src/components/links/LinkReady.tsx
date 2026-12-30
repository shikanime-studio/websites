import type { Access } from "../../rpc/contract";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useShareSheet } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useCopy } from "../../hooks/useCopy";
import { useWords } from "../../i18n/messages";

const APP_NAME = "Transfert";

/** A new link, to share from a phone or to copy. */
export function LinkReady({
  url,
  access = "link",
  again,
  onAgain,
}: {
  /** The path of the link on this site. */
  url: string;
  access?: Access;
  /** What the other button says. */
  again: string;
  onAgain: () => void;
}) {
  const t = useWords();
  const { share: shareWord } = useStudioWords();
  const { copied, copy, full } = useCopy(url);
  const share = useShareSheet();
  return (
    <div className="flex flex-col gap-3">
      <h2 className="studio-heading text-xl">{t("link.ready")}</h2>
      <code className="bg-surface border-border w-full border px-3 py-2 font-mono text-sm break-all">
        {full}
      </code>
      {share ? (
        <Button
          clickAction={() => share({ title: APP_NAME, url: full })}
          label={shareWord}
          variant="primary"
          width="100%"
        />
      ) : null}
      <Button
        clickAction={copy}
        label={t(copied ? "link.copied" : "link.copy")}
        variant={share ? "secondary" : "primary"}
        width="100%"
      />
      <Button
        clickAction={onAgain}
        label={again}
        variant="secondary"
        width="100%"
      />
      <Text color="secondary" size="sm">
        {t(access === "password" ? "link.hintPassword" : "link.hint")}
      </Text>
    </div>
  );
}
