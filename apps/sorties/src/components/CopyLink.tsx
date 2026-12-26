import { Button } from "@astryxdesign/core/Button";
import { useTranslator } from "@astryxdesign/core/i18n";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useState } from "react";
import { Panel } from "./Panel";

/** The one link of a sortie, to send around. */
export function CopyLink({ url }: { url: string }) {
  const t = useTranslator();
  const [isCopied, setIsCopied] = useState(false);
  return (
    <Panel label={t("sortie.shareTitle")}>
      <p className="text-secondary text-sm">{t("sortie.shareBody")}</p>
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <TextInput
            isLabelHidden
            isReadOnly
            label={t("sortie.shareTitle")}
            onChange={() => {}}
            value={url}
          />
        </div>
        <Button
          label={isCopied ? t("sortie.copied") : t("sortie.copyLink")}
          onClick={() => {
            void navigator.clipboard.writeText(url).then(() => {
              setIsCopied(true);
            });
          }}
          variant="secondary"
        />
      </div>
    </Panel>
  );
}
