import { StudioLeavingButton } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";

/** Opens the sortie in Google Calendar, once it is written there. */
export function EventLink({ href }: { href: string | null }) {
  const t = useWords();
  return href ? (
    <StudioLeavingButton
      href={href}
      label={t("plan.openEvent")}
      size="sm"
      target="_blank"
      variant="secondary"
    />
  ) : null;
}
