import {
  DropdownMenu,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@astryxdesign/core/DropdownMenu";
import { useWay } from "../../hooks/judging/useWay";
import { useWords } from "../../i18n/messages";
import { WayIcons, Ways } from "../../lib/judging/ways";

/** How the photos are looked at: all of them, or some against each other. */
export function WayMenu({ hasName }: { hasName: boolean }) {
  const t = useWords();
  const [way, setWay] = useWay();
  const Icon = WayIcons[way];
  return (
    <DropdownMenu
      button={{
        label: hasName ? t(`way.${way}`) : t("way"),
        icon: <Icon aria-hidden className="h-4 w-4" />,
        ...{ size: "sm", variant: "ghost" },
        ...{ isIconOnly: !hasName, tooltip: t("way") },
      }}
      hasChevron={hasName}
      menuWidth={220}
    >
      <DropdownMenuRadioGroup
        label={t("way")}
        value={way}
        onChange={(chosen) => {
          const next = Ways.find((one) => one === chosen);
          if (next) setWay(next);
        }}
      >
        {Ways.map((one) => (
          <DropdownMenuRadioItem
            key={one}
            value={one}
            label={t(`way.${one}`)}
          />
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenu>
  );
}
