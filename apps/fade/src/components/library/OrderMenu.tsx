import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuDivider,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@astryxdesign/core/DropdownMenu";
import { useAtom } from "@effect/atom-react";
import { ArrowDownUp } from "lucide-react";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { OrderKeys } from "../../lib/library/order";
import { orderAtom } from "../../lib/library/shown-atoms";

/** In which order the photos are, and whether that is turned around. */
export function OrderMenu() {
  const t = useWords();
  const isPhone = useIsPhone();
  const [order, setOrder] = useAtom(orderAtom);
  return (
    <DropdownMenu
      button={{
        label: t("order"),
        icon: <ArrowDownUp aria-hidden className="h-4 w-4" />,
        ...{ size: "sm", variant: "ghost", isIconOnly: isPhone },
        ...(isPhone && { tooltip: t("order") }),
      }}
      hasChevron={false}
      menuWidth={220}
    >
      <DropdownMenuRadioGroup
        label={t("order")}
        value={order.by}
        onChange={(chosen) => {
          const by = OrderKeys.find((key) => key === chosen);
          if (by) setOrder({ ...order, by });
        }}
      >
        {OrderKeys.map((by) => (
          <DropdownMenuRadioItem key={by} value={by} label={t(`order.${by}`)} />
        ))}
      </DropdownMenuRadioGroup>
      <DropdownMenuDivider />
      <DropdownMenuCheckboxItem
        label={t("order.reversed")}
        value={order.direction === "reversed"}
        onChange={(isOn) =>
          setOrder({ ...order, direction: isOn ? "reversed" : "usual" })
        }
      />
    </DropdownMenu>
  );
}
