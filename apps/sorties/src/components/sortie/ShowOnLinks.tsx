import { Button } from "@astryxdesign/core/Button";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { Check } from "lucide-react";
import { useShowOnLinks } from "../../hooks/sortie/useShowOnLinks";
import { useWords } from "../../i18n/messages";

/** Puts a sortie on the page of links of who runs it, and says it is there. */
export function ShowOnLinks({ token }: { token: string }) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const { isShown, isWaiting, show } = useShowOnLinks(token);
  if (isShown) {
    return (
      <p
        className="text-secondary flex h-10 items-center justify-center gap-2 text-sm"
        role="status"
      >
        <Check aria-hidden className="size-4" />
        {t("sortie.onLinks")}
      </p>
    );
  }
  return (
    <Button
      isLoading={isWaiting}
      label={t("sortie.toLinks")}
      onClick={() => void show()}
      variant="ghost"
      width="100%"
      {...onlineOnly}
    />
  );
}
