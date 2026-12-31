import type { Delivery } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { useLocale } from "@astryxdesign/core/i18n";
import { StudioLeavingButton } from "@shikanime-studio/design";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { FileSize } from "@shikanime-studio/std";
import { useRemoveDelivery } from "../../hooks/delivery/useRemoveDelivery";
import { useWords } from "../../i18n/messages";
import { formatTimestamp } from "../../lib/format";

/** How much it is, and who sent it until when. */
function About({
  delivery: { fileCount, size, sender, isExpired, isReady, expiresAt },
}: {
  delivery: Delivery;
}) {
  const t = useWords();
  const lang = useLocale();
  const date = formatTimestamp(expiresAt, lang);
  const sent = isReady
    ? t("files.until", { name: sender, date })
    : t("files.unfinished");
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-sm">
        {t("files.count", {
          count: fileCount,
          size: FileSize.format(size, lang),
        })}
      </span>
      <span className="text-secondary text-xs">
        {isExpired ? t("files.expired", { date }) : sent}
      </span>
    </div>
  );
}

/** What one person sent at once, to open or to take back. */
export function DeliveryRow({
  delivery,
  onRefused,
  token,
}: {
  delivery: Delivery;
  onRefused: () => void;
  token: string;
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const { isRemoving, remove } = useRemoveDelivery({
    id: delivery.id,
    token,
    onRefused,
  });
  return (
    <li className="border-border flex flex-wrap items-center justify-between gap-3 border-b py-3">
      <About delivery={delivery} />
      <div className="flex flex-wrap gap-2">
        <StudioLeavingButton
          {...(delivery.isExpired || !delivery.isReady
            ? { isDisabled: true }
            : { href: delivery.url })}
          label={t("files.open")}
          {...onlineOnly}
          size="sm"
          target="_blank"
          variant="secondary"
        />
        {delivery.isMine ? (
          <Button
            isLoading={isRemoving}
            label={t("files.remove")}
            {...onlineOnly}
            onClick={() => {
              void remove();
            }}
            size="sm"
            variant="ghost"
          />
        ) : null}
      </div>
    </li>
  );
}
