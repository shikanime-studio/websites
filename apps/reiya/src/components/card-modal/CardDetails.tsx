import type { Card } from "../../rpc/contract";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { useWords } from "../../i18n/messages";
import { CardArtist } from "./CardArtist";
import { CardDescription } from "./CardDescription";
import { CardUses } from "./CardUses";

/** What it is, what it costs, who makes it and what it may be used for. */
export function CardDetails({ card }: { card: Card }) {
  const t = useWords();
  const price = new Intl.NumberFormat(formattingTag[useLanguage()], {
    style: "currency",
    currency: "EUR",
  }).format(20 + (String(card.id).length % 80));

  return (
    <div className="flex flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-6 pt-2 pb-8 md:px-8">
      <div className="text-sm text-secondary">{t("card.kind")}</div>

      <div className="flex flex-col gap-2">
        <h2 className="studio-heading text-3xl">{card.title}</h2>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-semibold text-primary">
            {t("card.from", { price })}
          </span>
        </div>
      </div>

      <CardUses />
      <CardArtist artist={card.artist} />

      <div className="border-accent border-l-2 py-1 pl-4 text-sm leading-relaxed text-secondary">
        {t("card.note")}
      </div>

      <CardDescription reviewCount={card.reviewCount} />
    </div>
  );
}
