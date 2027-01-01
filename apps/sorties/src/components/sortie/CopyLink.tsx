import type { ReactNode } from "react";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { StudioPanel, useShareSheet } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { Link } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { CopyButton } from "./CopyButton";

/** The one link of a sortie, to send around. */
export function CopyLink({
  title,
  url,
  children,
  isNext = false,
}: {
  /** What the sortie is called. */
  title: string;
  url: string;
  /** What else there is to do with it. */
  children?: ReactNode;
  /** Whether sending it is what there is to do now. */
  isNext?: boolean;
}) {
  const t = useWords();
  const { share: shareWord } = useStudioWords();
  const share = useShareSheet();
  const variant = isNext ? "primary" : "secondary";
  return (
    <StudioPanel icon={<Link />} label={t("sortie.shareTitle")}>
      <p className="text-secondary text-sm">{t("sortie.shareBody")}</p>
      {share ? (
        <Button
          clickAction={() => share({ title, url })}
          label={shareWord}
          variant={variant}
          width="100%"
        />
      ) : null}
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
        <CopyButton url={url} variant={share ? "secondary" : variant} />
      </div>
      {children}
    </StudioPanel>
  );
}
