import type { ReactNode } from "react";
import type { CardList } from "../../rpc/contract";
import { Button } from "@astryxdesign/core/Button";
import { Carousel } from "@astryxdesign/core/Carousel";
import { Spinner } from "@astryxdesign/core/Spinner";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import * as stylex from "@stylexjs/stylex";

import { Image } from "@unpic/react";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { ArrowRight } from "lucide-react";
import { Activity } from "react";
import { useArtistName } from "../../hooks/useArtistName";
import { useCardResult } from "../../hooks/useCardResult";
import { useWords } from "../../i18n/messages";
import {
  artistsAtom,
  charactersAtom,
  eventsAtom,
  showcasesAtom,
} from "../../rpc/client";
import { EmptyState } from "../EmptyState";
import { Tabs } from "../Tabs";
import { Featured } from "./Featured";
import { FilterBar, FilterButton } from "./FilterBar";
import { Gallery, ShowcaseGalleryContent } from "./Gallery";

const styles = stylex.create({
  regions: { width: "100%" },
});

const REGIONS = [
  "usa",
  "europe",
  "japan",
  "asia",
  "online",
  "popup",
] as const;

const FILTERS = [
  "random",
  "latest",
  "ai",
  "gamemakers",
  "verified",
  "basePrice",
  "availability",
] as const;

interface ExploreSectionProps {
  className?: string;
  children?: ReactNode;
}

interface ExploreSectionHeadProps {
  className?: string;
  children?: ReactNode;
}

export function ExploreSectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="flex items-center gap-2 studio-heading text-xl">
      {children}
    </h2>
  );
}

export function ExploreSectionExpend({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <RouterLink
      href={href}
      className="flex items-center gap-1 text-sm font-semibold text-primary transition-colors hover:text-secondary"
    >
      {children}
      <ArrowRight className="h-3 w-3" />
    </RouterLink>
  );
}

export function ExploreSectionHead({
  className = "",
  children,
}: ExploreSectionHeadProps) {
  return (
    <div className={`flex items-center justify-between px-1 ${className}`}>
      {children}
    </div>
  );
}

export function ExploreSection({
  className = "",
  children,
}: ExploreSectionProps) {
  return (
    <section className={`flex flex-col gap-6 ${className}`}>{children}</section>
  );
}

function ExploreFeaturedContent() {
  const t = useWords();
  const result = useCardResult(showcasesAtom);
  const items: CardList = getOrElse(result, () => []);

  return (
    <>
      <Activity mode={isInitial(result) ? "visible" : "hidden"}>
        <div className="flex justify-center py-12">
          <Spinner aria-label={t("loading")} size="lg" />
        </div>
      </Activity>
      <Activity mode={isInitial(result) ? "hidden" : "visible"}>
        <Featured items={items} />
      </Activity>
    </>
  );
}

export function ExploreFeatured({ className, children }: ExploreSectionProps) {
  return (
    <ExploreSection className={className ?? ""}>
      {children}
      <ExploreFeaturedContent />
    </ExploreSection>
  );
}

function ExploreArtistsContent() {
  const t = useWords();
  const result = useCardResult(artistsAtom);
  const items: CardList = getOrElse(result, () => []);

  return (
    <>
      <Activity mode={isInitial(result) ? "visible" : "hidden"}>
        <div className="flex justify-center py-12">
          <Spinner aria-label={t("loading")} size="lg" />
        </div>
      </Activity>
      <Activity mode={isInitial(result) ? "hidden" : "visible"}>
        <Featured items={items} />
      </Activity>
    </>
  );
}

export function ExploreArtists({ className, children }: ExploreSectionProps) {
  return (
    <ExploreSection className={className ?? ""}>
      {children}
      <ExploreArtistsContent />
    </ExploreSection>
  );
}

function ExploreCharactersContent() {
  const t = useWords();
  const result = useCardResult(charactersAtom);
  const items: CardList = getOrElse(result, () => []);

  return (
    <>
      <Activity mode={isInitial(result) ? "visible" : "hidden"}>
        <div className="flex justify-center py-12">
          <Spinner aria-label={t("loading")} size="lg" />
        </div>
      </Activity>
      <Activity mode={isInitial(result) ? "hidden" : "visible"}>
        <Featured items={items} />
      </Activity>
    </>
  );
}

export function ExploreCharacters({
  className,
  children,
}: ExploreSectionProps) {
  return (
    <ExploreSection className={className ?? ""}>
      {children}
      <ExploreCharactersContent />
    </ExploreSection>
  );
}

function ExploreConventionsContent() {
  const t = useWords();
  const artistName = useArtistName();
  const day = new Intl.DateTimeFormat(formattingTag[useLanguage()], {
    month: "short",
    day: "numeric",
    // The same day on the server and in every browser.
    timeZone: "UTC",
  });
  const result = useCardResult(eventsAtom);
  const events: CardList = getOrElse(result, () => []);

  return (
    <ExploreSection>
      <ExploreSectionHead>
        <ExploreSectionTitle>{t("explore.events")}</ExploreSectionTitle>
        <ExploreSectionExpend href="/explore?type=events">
          {t("explore.allEvents")}
        </ExploreSectionExpend>
      </ExploreSectionHead>
      <Carousel
        hasButtons={false}
        hasEdgeFade={false}
        aria-label={t("explore.events")}
        xstyle={styles.regions}
      >
        {REGIONS.map((region) => (
          <Button
            key={region}
            label={t(`region.${region}`)}
            size="sm"
            variant="secondary"
          />
        ))}
      </Carousel>

      <Activity mode={isInitial(result) ? "visible" : "hidden"}>
        <div className="flex h-64 w-full items-center justify-center">
          <Spinner aria-label={t("loading")} size="lg" />
        </div>
      </Activity>

      <Activity mode={isInitial(result) ? "hidden" : "visible"}>
        {events.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {events.map((event) => {
              const image = event.images[0];

              return (
                <RouterLink
                  href={event.href}
                  className="group flex cursor-pointer flex-col gap-1"
                  key={event.id}
                >
                  {image ? (
                    <div className="relative aspect-square overflow-hidden bg-surface">
                      <Image
                        src={image.src}
                        width={image.width}
                        height={image.height}
                        layout="constrained"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        alt={event.title}
                      />
                      <div className="absolute top-2 left-2 bg-body/90 p-1">
                        <div className="h-4 w-4 rounded-full bg-error"></div>
                      </div>
                    </div>
                  ) : null}
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-secondary">
                      {event.startsAt && day.format(new Date(event.startsAt))}
                    </span>
                  </div>
                  <h4 className="truncate text-sm font-semibold text-primary">
                    {event.title}
                  </h4>
                  <div className="text-xs font-semibold text-primary">
                    {artistName(event.artist)}
                  </div>
                </RouterLink>
              );
            })}
          </div>
        ) : (
          <EmptyState
            title={t("explore.noEvents")}
            description={t("explore.noEventsHint")}
          />
        )}
      </Activity>
    </ExploreSection>
  );
}

export function ExploreConventions() {
  return <ExploreConventionsContent />;
}

function ExploreShowcaseContent() {
  const t = useWords();

  return (
    <Tabs
      defaultTab="findings"
      tabs={[
        { value: "artists", label: t("explore.artists"), content: null },
        {
          value: "findings",
          label: t("explore.findings"),
          content: (
            <div className="flex flex-col gap-6">
              <FilterBar>
                <FilterButton label={t("filter.category")} hasDropdown />
                <FilterButton label={t("filter.licenses")} hasDropdown />
                <FilterButton label={t("filter.service")} hasDropdown />
                <FilterButton label={t("filter.price")} hasDropdown />
                <FilterButton label={t("filter.sale")} />
                {FILTERS.map((filter) => (
                  <FilterButton key={filter} label={t(`filter.${filter}`)} />
                ))}
              </FilterBar>

              <Gallery>
                <ShowcaseGalleryContent atom={showcasesAtom} />
              </Gallery>
            </div>
          ),
        },
      ]}
    />
  );
}

export function ExploreShowcase() {
  return <ExploreShowcaseContent />;
}
