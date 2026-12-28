import type { Delivery } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { useLocale } from "@astryxdesign/core/i18n";
import { useOnlineOnly } from "@shikanime-studio/app/use-online-only";
import { formatBytes } from "@shikanime-studio/preview/format-bytes";
import { useRemoveDelivery } from "../../hooks/delivery/useRemoveDelivery";
import { useWords } from "../../i18n/messages";
import { formatTimestamp } from "../../lib/format";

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
  const lang = useLocale();
  const onlineOnly = useOnlineOnly();
  const { isRemoving, remove } = useRemoveDelivery({
    id: delivery.id,
    token,
    onRefused,
  });
  const { isExpired } = delivery;
  const date = formatTimestamp(delivery.expiresAt, lang);

  return (
    <li className="border-border flex flex-wrap items-center justify-between gap-3 border-b py-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm">
          {t("files.count", {
            count: delivery.fileCount,
            size: formatBytes(delivery.size, lang),
          })}
        </span>
        <span className="text-secondary text-xs">
          {isExpired
            ? t("files.expired", { date })
            : delivery.isReady
              ? t("files.until", { name: delivery.sender, date })
              : t("files.unfinished")}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          {...(isExpired || !delivery.isReady
            ? { isDisabled: true }
            : {
                href: delivery.url,
                rel: "noopener noreferrer",
                target: "_blank",
              })}
          label={t("files.open")}
          {...onlineOnly}
          size="sm"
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
