import { Button } from "@astryxdesign/core/Button";
import { useWords } from "../../i18n/messages";

/** Opens the sortie in Google Calendar, once it is written there. */
export function EventLink({ href }: { href: string | null }) {
  const t = useWords();
  return href ? (
    <div>
      <Button
        href={href}
        label={t("plan.openEvent")}
        rel="noopener noreferrer"
        size="sm"
        target="_blank"
        variant="ghost"
      />
    </div>
  ) : null;
}
