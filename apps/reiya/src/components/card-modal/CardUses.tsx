import { Check, X } from "lucide-react";
import { useWords } from "../../i18n/messages";

const USES = [
  { icon: Check, use: "card.personal" },
  { icon: X, use: "card.monetized" },
  { icon: X, use: "card.commercial" },
] as const;

/** What a piece may be used for, and what not. */
export function CardUses() {
  const t = useWords();
  return (
    <div className="flex flex-col gap-2 text-sm text-secondary">
      {USES.map(({ icon: Icon, use }) => (
        <div key={use} className="flex items-center gap-2">
          <Icon className="text-secondary" /> {t(use)}
        </div>
      ))}
    </div>
  );
}
