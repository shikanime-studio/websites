import type { Delivery, Making } from "../../lib/types";
import { StudioLeavingButton } from "@shikanime-studio/design";
import { takeLinkUrl } from "@shikanime-studio/fade-sdk/take-link";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useConnect } from "../../hooks/delivery/useConnect";
import { useMakeProject } from "../../hooks/delivery/useMakeProject";
import { useWords } from "../../i18n/messages";
import { FADE_SITE } from "../../lib/config";

/** Takes the photos to Fade, into the project of the sortie. */
export function EditInFade({
  delivery,
  making,
  project,
  token,
}: {
  delivery: Delivery;
  making: Making;
  project: string | null;
  token: string;
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const { isConnecting, connect } = useConnect("fade-project-making");
  const { isMaking, make } = useMakeProject({
    delivery,
    onRefused: connect,
    token,
  });
  return (
    <StudioLeavingButton
      {...(making === "none"
        ? { href: takeLinkUrl(FADE_SITE, delivery.transfer, project) }
        : {
            isLoading: isMaking || isConnecting,
            onClick: () => {
              void (making === "ready" ? make() : connect());
            },
          })}
      label={t("files.edit")}
      to={FADE_SITE}
      {...onlineOnly}
      size="sm"
      variant="secondary"
    />
  );
}
