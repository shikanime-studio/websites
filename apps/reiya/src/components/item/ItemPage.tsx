import type { ItemType } from "@shikanime-studio/reiya-sdk/contract";
import { PageShell, StudioPath, StudioStatus } from "@shikanime-studio/design";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import { useArtistName } from "../../hooks/useArtistName";
import { useCategoryName } from "../../hooks/useCategoryName";
import { useWords } from "../../i18n/messages";
import { priceText } from "../../lib/price";
import { ConventionLines } from "../convention/ConventionLines";
import { MerchSection } from "../gallery/MerchSection";
import { ReportItem } from "../reports/ReportItem";
import { ItemMaker } from "./ItemMaker";
import { ItemPictures } from "./ItemPictures";
import { ShareLink } from "./ShareLink";
import { ShopLink } from "./ShopLink";

/** One piece of merch: what it is, who makes it and where it is sold. */
export function ItemPage({ item }: { item: ItemType }) {
  const t = useWords();
  const { card, more } = item;
  const maker = useArtistName()(card.artist);
  return (
    <>
      <StudioPath
        current={card.title}
        levels={[{ href: "/explore", label: t("nav.explore") }]}
      />
      <PageShell>
        <div className="grid items-start gap-6 md:grid-cols-2 lg:gap-10">
          <ItemPictures card={card} key={card.id} />
          <ItemAbout item={item} />
        </div>
        <MerchSection cards={more} title={t("item.more", { artist: maker })} />
      </PageShell>
    </>
  );
}

function ItemAbout({
  item: { card, description, shopUrl },
}: {
  item: ItemType;
}) {
  const t = useWords();
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <ItemTitle card={card} />
      <ItemMaker artist={card.artist} />
      {description && <p className="leading-relaxed">{description}</p>}
      {shopUrl && <ShopLink url={shopUrl} />}
      <div className="flex flex-wrap gap-2">
        <ShareLink path={card.href} title={card.title} />
        <ReportItem id={card.id} />
      </div>
      <ConventionLines
        conventions={card.conventions ?? []}
        title={t("item.findAt")}
      />
      <ItemSeries card={card} />
    </div>
  );
}

function ItemTitle({
  card: { category, price, status, title },
}: Pick<ItemType, "card">) {
  const t = useWords();
  const tag = formattingTag[useLanguage()];
  const categoryName = useCategoryName();
  return (
    <header className="flex flex-col gap-2">
      {category && (
        <RouterLink
          className="text-secondary flex w-fit items-center text-sm hover:underline pointer-coarse:min-h-10"
          href={`/explore?category=${encodeURIComponent(category.id)}`}
        >
          {categoryName(category.name)}
        </RouterLink>
      )}
      <h1 className="studio-heading text-3xl break-words">{title}</h1>
      <div className="flex flex-wrap items-center gap-4">
        {price && (
          <p className="text-2xl font-semibold">{priceText(price, tag)}</p>
        )}
        <StudioStatus light={status === "OPEN" ? "on" : "off"}>
          {t(status === "OPEN" ? "card.available" : "card.soldOut")}
        </StudioStatus>
      </div>
    </header>
  );
}

/** The works it is from, each leading to all merch of it. */
function ItemSeries({ card: { series = [] } }: Pick<ItemType, "card">) {
  const t = useWords();
  if (series.length === 0) return null;
  return (
    <ul aria-label={t("filter.series")} className="flex flex-wrap gap-2">
      {series.map(({ id, name }) => (
        <li key={id}>
          <RouterLink
            className="border-border hover:border-primary flex min-h-10 items-center border px-3 text-sm transition-colors"
            href={`/explore?series=${encodeURIComponent(id)}`}
          >
            {name}
          </RouterLink>
        </li>
      ))}
    </ul>
  );
}
