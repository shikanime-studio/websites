import type { LucideIcon } from "lucide-react";
import type { MessageKey } from "../../i18n/messages";
import { Text } from "@astryxdesign/core/Text";
import { Fingerprint, LayoutGrid, ShieldCheck } from "lucide-react";
import { useWords } from "../../i18n/messages";

const FEATURES: Array<{
  icon: LucideIcon;
  title: MessageKey;
  body: MessageKey;
}> = [
  {
    icon: Fingerprint,
    title: "home.everywhereTitle",
    body: "home.everywhereBody",
  },
  {
    icon: LayoutGrid,
    title: "home.appsTitle",
    body: "home.appsBody",
  },
  {
    icon: ShieldCheck,
    title: "home.controlTitle",
    body: "home.controlBody",
  },
];

/** What an account is good for. */
export function Features() {
  const t = useWords();
  return (
    <ul className="flex flex-col gap-5">
      {FEATURES.map((feature) => (
        <li key={feature.title} className="flex items-start gap-3.5">
          <span className="border-border text-primary border flex size-9 shrink-0 items-center justify-center">
            <feature.icon size={17} aria-hidden />
          </span>
          <div className="flex flex-col gap-1">
            <Text weight="semibold">{t(feature.title)}</Text>
            <Text size="sm" color="secondary">
              {t(feature.body)}
            </Text>
          </div>
        </li>
      ))}
    </ul>
  );
}
