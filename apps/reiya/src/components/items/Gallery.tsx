import type * as AsyncResultType from "effect/reactivity/AsyncResult";
import type { Atom } from "effect/reactivity/Atom";
import type { ReactNode } from "react";
import type { Card as CardData, CardList } from "../../rpc/contract";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { Image } from "@unpic/react";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { Activity } from "react";
import { useCardResult } from "../../hooks/useCardResult";
import { useWords } from "../../i18n/messages";
import { EmptyState } from "../EmptyState";
import {
  Card,
  CardBookmark,
  CardCarousel,
  CardInfo,
  CardShowcaseCarousel,
  CardStatus,
} from "./Card";
import { CardModal } from "./CardModal";
import { SkeletonCard } from "./SkeletonCard";

interface GalleryProps {
  children?: ReactNode;
}

export function Gallery({ children }: GalleryProps) {
  return (
    <div className="columns-1 gap-3 sm:columns-2 lg:columns-4">{children}</div>
  );
}

interface GalleryItemProps {
  children: ReactNode;
}

export function GalleryItem({ children }: GalleryItemProps) {
  return <div className="mb-4 break-inside-avoid">{children}</div>;
}

type CardsAtom = Atom<AsyncResultType.AsyncResult<CardList, unknown>>;

interface GalleryContentProps {
  atom: CardsAtom;
  variant?: "default" | "showcase";
}

export function GalleryItems({
  items,
  variant = "default",
  onSelect,
}: {
  items: CardList;
  variant?: "default" | "showcase";
  onSelect: (card: CardData) => void;
}) {
  const t = useWords();
  const CardComponent =
    variant === "showcase" ? CardShowcaseCarousel : CardCarousel;

  if (items.length === 0) {
    return (
      <div className="w-full [column-span:all]">
        <EmptyState
          title={t("search.none")}
          description={t("search.noneHint")}
        />
      </div>
    );
  }

  return items.map((item) => (
    <GalleryItem key={item.id}>
      <Card>
        <CardComponent
          title={item.title}
          href={item.href}
          onClick={() => {
            onSelect(item);
          }}
          images={item.images.map((img, i) => (
            <Image
              key={img.src}
              src={img.src}
              alt={t("gallery.image", { title: item.title, number: i + 1 })}
              width={img.width}
              height={img.height}
              layout="constrained"
              className="h-full w-full object-contain"
            />
          ))}
        >
          <CardStatus status={item.status} />
          <CardBookmark />
        </CardComponent>
        <CardInfo
          {...item}
          onClick={() => {
            onSelect(item);
          }}
        />
      </Card>
    </GalleryItem>
  ));
}

export function GalleryContent({
  atom,
  variant = "default",
}: GalleryContentProps) {
  const t = useWords();
  const result = useCardResult(atom, t("gallery.failed"));
  const items = getOrElse(result, () => []);
  const [opened, open] = useWindowInAddress("open");
  const selectedCard = items.find((item) => item.href === opened);

  return (
    <>
      <Activity mode={isInitial(result) ? "visible" : "hidden"}>
        {Array.from({ length: 8 }).map(() => (
          <GalleryItem key={crypto.randomUUID()}>
            <SkeletonCard />
          </GalleryItem>
        ))}
      </Activity>
      <Activity mode={isInitial(result) ? "hidden" : "visible"}>
        <GalleryItems
          items={items}
          variant={variant}
          onSelect={(item) => {
            open(item.href);
          }}
        />
      </Activity>
      {selectedCard && (
        <CardModal
          card={selectedCard}
          onClose={() => {
            open(null);
          }}
        />
      )}
    </>
  );
}

export function ShowcaseGalleryContent({
  atom,
}: Omit<GalleryContentProps, "variant">) {
  const t = useWords();
  const result = useCardResult(atom, t("gallery.failed"));
  const items = getOrElse(result, () => []);
  const [opened, open] = useWindowInAddress("open");
  const selectedCard = items.find((item) => item.href === opened);

  return (
    <>
      <Activity mode={isInitial(result) ? "visible" : "hidden"}>
        {Array.from({ length: 8 }).map(() => (
          <GalleryItem key={crypto.randomUUID()}>
            <SkeletonCard />
          </GalleryItem>
        ))}
      </Activity>
      <Activity mode={isInitial(result) ? "hidden" : "visible"}>
        {items.length > 0 ? (
          items.map((item) => (
            <GalleryItem key={item.id}>
              <Card>
                <CardShowcaseCarousel
                  title={item.title}
                  href={item.href}
                  onClick={() => {
                    open(item.href);
                  }}
                  images={item.images.map((img, i) => (
                    <Image
                      key={img.src}
                      src={img.src}
                      alt={t("gallery.image", { title: item.title, number: i + 1 })}
                      width={img.width}
                      height={img.height}
                      layout="constrained"
                      className="h-full w-full object-contain"
                    />
                  ))}
                />
                <CardInfo
                  {...item}
                  onClick={() => {
                    open(item.href);
                  }}
                />
              </Card>
            </GalleryItem>
          ))
        ) : (
          <div className="w-full [column-span:all]">
            <EmptyState
              title={t("gallery.noShowcases")}
              description={t("gallery.noShowcasesHint")}
            />
          </div>
        )}
      </Activity>
      {selectedCard && (
        <CardModal
          card={selectedCard}
          onClose={() => {
            open(null);
          }}
        />
      )}
    </>
  );
}
