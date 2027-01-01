import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { CalendarDays, MapPin } from "lucide-react";
import { priceText } from "../../lib/price";

/** What a piece costs and where it is sold next, or when a convention begins. */
export function CardFacts({
  card: { conventions = [], price, startsAt },
}: {
  card: Pick<Card, "conventions" | "price" | "startsAt">;
}) {
  const tag = formattingTag[useLanguage()];
  const [next] = conventions;
  return (
    <>
      {price && (
        <p className="text-primary text-sm font-semibold">
          {priceText(price, tag)}
        </p>
      )}
      {next && (
        <p className="text-accent flex items-center gap-1 text-xs">
          <MapPin aria-hidden className="h-3 w-3 shrink-0" />
          <span className="truncate">{next.name}</span>
        </p>
      )}
      {startsAt && (
        <p className="text-primary flex items-center gap-1 text-xs">
          <CalendarDays aria-hidden className="h-3 w-3 shrink-0" />
          {new Intl.DateTimeFormat(tag, {
            dateStyle: "medium",
            // The same day on the server and in every browser.
            timeZone: "UTC",
          }).format(new Date(startsAt))}
        </p>
      )}
    </>
  );
}
