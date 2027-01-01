import type { Delivery } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { useLocale } from "@astryxdesign/core/i18n";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { FileSize } from "@shikanime-studio/std";
import { useRemoveDelivery } from "../../hooks/delivery/useRemoveDelivery";
import { useWords } from "../../i18n/messages";
import { formatTimestamp } from "../../lib/format";
import { DeliveredFiles } from "./DeliveredFiles";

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

interface RowProps {
  delivery: Delivery;
  onRefused: () => void;
  token: string;
}

/** Takes back what someone sent themselves. */
function RemoveButton({ delivery: { id }, onRefused, token }: RowProps) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const { isRemoving, remove } = useRemoveDelivery({ id, token, onRefused });
  return (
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
  );
}

/** What one person sent at once, to look at, to save or to take back. */
export function DeliveryRow(props: RowProps) {
  const { delivery } = props;
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const [shown, show] = useWindowInAddress("files");
  const isGone = delivery.isExpired || !delivery.isReady;
  const isShown = !isGone && shown === delivery.id;
  return (
    <li className="border-border flex flex-wrap items-center justify-between gap-3 border-b py-3">
      <About delivery={delivery} />
      <div className="flex flex-wrap gap-2">
        <Button
          aria-expanded={isShown}
          isDisabled={isGone}
          label={t(isShown ? "files.hide" : "files.see")}
          {...onlineOnly}
          onClick={() => {
            show(isShown ? null : delivery.id);
          }}
          size="sm"
          variant="secondary"
        />
        {delivery.isMine ? <RemoveButton {...props} /> : null}
      </div>
      {isShown ? <DeliveredFiles delivery={delivery} /> : null}
    </li>
  );
}
