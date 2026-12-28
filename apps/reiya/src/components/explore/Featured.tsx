import type { Card as CardData, CardList } from "../../rpc/contract";
import { Carousel } from "@astryxdesign/core/Carousel";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import { RouterLink } from "@shikanime-studio/design/router";
import * as stylex from "@stylexjs/stylex";
import { Image } from "@unpic/react";
import { ArrowRight } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { Card, CardBookmark, CardCarousel, CardInfo, CardStatus } from "../cards/Card";
import { EmptyState } from "../pages/EmptyState";

const styles = stylex.create({
  // Runs to the edges of a phone's screen.
  items: {
    marginInline: {
      "default": `calc(-1 * ${spacingVars["--spacing-4"]})`,
      "@media (min-width: 40rem)": "0",
    },
    width: "100%",
  },
});

interface FeaturedCarouselItemProps {
  item: CardData;
}

function FeaturedCarouselItem({ item }: FeaturedCarouselItemProps) {
  const t = useWords();
  return (
    <div className="w-70 min-w-70 sm:w-[320px] sm:min-w-[320px]">
      <Card>
        <div className="w-full">
          <CardCarousel
            title={item.title}
            href={item.href}
            images={item.images.map((img, i) => (
              <Image
                key={img.src}
                src={img.src}
                alt={t("gallery.image", {
                  title: item.title,
                  number: i + 1,
                })}
                width={img.width}
                height={img.height}
                layout="constrained"
                className="h-full w-full object-contain"
              />
            ))}
          >
            <CardStatus status={item.status} />
            <CardBookmark />
          </CardCarousel>
        </div>
        <CardInfo {...item} />
      </Card>
    </div>
  );
}

interface FeaturedProps {
  title?: string;
  items: CardList;
  className?: string;
  viewAllLink?: string;
}

export function Featured({
  title,
  items,
  className = "",
  viewAllLink,
}: FeaturedProps) {
  const t = useWords();
  return (
    <div className={`flex w-full flex-col gap-6 ${className}`}>
      {(title ?? viewAllLink) && (
        <div className="flex items-center justify-between px-1">
          {title && <h2 className="studio-heading text-xl">{title}</h2>}
          {viewAllLink && (
            <RouterLink
              href={viewAllLink}
              className="flex items-center gap-1 text-sm font-semibold text-primary transition-colors hover:text-secondary"
            >
              {t("viewAll")}
              <ArrowRight className="h-3 w-3" />
            </RouterLink>
          )}
        </div>
      )}

      {items.length > 0 ? (
        <Carousel
          hasButtons={false}
          hasEdgeFade={false}
          xstyle={styles.items}
        >
          {items.map((item) => (
            <FeaturedCarouselItem key={item.id} item={item} />
          ))}
        </Carousel>
      ) : (
        <EmptyState
          title={t("featured.none")}
          description={t("featured.noneHint")}
        />
      )}
    </div>
  );
}
