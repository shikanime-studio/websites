import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { useWords } from "../../i18n/messages";
import { priceText } from "../../lib/price";
import { CardArtist } from "./CardArtist";
import { CardDescription } from "./CardDescription";
import { CardUses } from "./CardUses";

/** What it is, what it costs if that is known, who makes it and what it may be used for. */
export function CardDetails({ card }: { card: Card }) {
  const t = useWords();
  const tag = formattingTag[useLanguage()];

  return (
    <section
      aria-label={card.title}
      className="flex flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-6 pt-2 pb-8 md:px-8"
      // What scrolls has to take the keyboard, and it may hold no key.
      // eslint-disable-next-line a11y/plain-tabindex
      tabIndex={0}
    >
      <div className="text-sm text-secondary">{t("card.kind")}</div>

      <div className="flex flex-col gap-2">
        <h2 className="studio-heading text-3xl">{card.title}</h2>
        {card.price && (
          <p className="text-2xl font-semibold text-primary">
            {priceText(card.price, tag)}
          </p>
        )}
      </div>

      <CardUses />
      <CardArtist artist={card.artist} />

      <div className="border-accent border-l-2 py-1 pl-4 text-sm leading-relaxed text-secondary">
        {t("card.note")}
      </div>

      <CardDescription />
    </section>
  );
}
