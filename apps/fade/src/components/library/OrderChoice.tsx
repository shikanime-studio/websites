import { Text } from "@astryxdesign/core/Text";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { useAtom } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { OrderKeys } from "../../lib/library/order";
import { orderAtom } from "../../lib/library/shown-atoms";

/** The order of the photos, where a menu of its own has no room. */
export function OrderChoice() {
  const t = useWords();
  const [order, setOrder] = useAtom(orderAtom);
  const isReversed = order.direction === "reversed";
  return (
    <div
      role="group"
      aria-label={t("order")}
      className="flex flex-col gap-1"
    >
      <Text type="supporting">{t("order")}</Text>
      <div className="flex flex-wrap gap-1">
        {OrderKeys.map((by) => (
          <ToggleButton
            key={by}
            isPressed={order.by === by}
            label={t(`order.${by}`)}
            onPressedChange={() => setOrder({ ...order, by })}
            size="sm"
          />
        ))}
        <ToggleButton
          isPressed={isReversed}
          label={t("order.reversed")}
          onPressedChange={() =>
            setOrder({ ...order, direction: isReversed ? "usual" : "reversed" })
          }
          size="sm"
        />
      </div>
    </div>
  );
}
