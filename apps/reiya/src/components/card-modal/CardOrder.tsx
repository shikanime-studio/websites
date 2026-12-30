import { Button } from "@astryxdesign/core/Button";
import { StudioIconButton } from "@shikanime-studio/design";
import * as stylex from "@stylexjs/stylex";
import { Heart, Share } from "lucide-react";
import { useWords } from "../../i18n/messages";

const styles = stylex.create({
  request: { flex: "1" },
});

/** Asks for the piece, always in reach under the details. */
export function CardOrder() {
  const t = useWords();
  return (
    <div className="sticky bottom-0 mt-auto border-t border-border bg-body p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="flex gap-3">
        <Button
          label={t("card.request")}
          variant="primary"
          xstyle={styles.request}
        />
        <StudioIconButton
          icon={<Heart className="h-5 w-5" />}
          label={t("card.like")}
          variant="secondary"
        />
        <StudioIconButton
          icon={<Share className="h-5 w-5" />}
          label={t("card.share")}
          variant="secondary"
        />
      </div>
    </div>
  );
}
