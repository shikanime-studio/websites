import { Button } from "@astryxdesign/core/Button";
import { Carousel } from "@astryxdesign/core/Carousel";
import * as stylex from "@stylexjs/stylex";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { useCardResult } from "../../hooks/useCardResult";
import { useWords } from "../../i18n/messages";
import { eventsAtom } from "../../rpc/client";
import { CardRowLoading } from "../cards/CardsLoading";
import { EmptyState } from "../pages/EmptyState";
import { EventCard } from "./EventCard";
import { ExploreSection } from "./ExploreSection";

const styles = stylex.create({
  regions: { width: "100%" },
});

const REGIONS = ["usa", "europe", "japan", "asia", "online", "popup"] as const;

/** The conventions to come, by region. */
export function ExploreEvents() {
  const t = useWords();
  return (
    <ExploreSection
      title={t("explore.events")}
      href="/explore?type=events"
      more={t("explore.allEvents")}
    >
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
      <Events />
    </ExploreSection>
  );
}

function Events() {
  const t = useWords();
  const result = useCardResult(eventsAtom);
  if (isInitial(result)) return <CardRowLoading />;

  const events = getOrElse(result, () => []);
  return events.length > 0 ? (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
      {events.map((event) => (
        <EventCard key={event.id} event={event} />
      ))}
    </div>
  ) : (
    <EmptyState
      title={t("explore.noEvents")}
      description={t("explore.noEventsHint")}
    />
  );
}
