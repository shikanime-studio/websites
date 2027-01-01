import type { Point } from "@shikanime-studio/foundation/places/place";
import type { LivePerson } from "@shikanime-studio/sorties-sdk/live";
import type { Sortie } from "../../lib/types";
import { StudioLight, StudioPanel } from "@shikanime-studio/design";
import { Navigation } from "lucide-react";
import { useEffect, useRef } from "react";
import { useHasMap } from "../../hooks/useHasMap";
import { useLivePositions } from "../../hooks/useLivePositions";
import { useNow } from "../../hooks/useNow";
import { useOnScreen } from "../../hooks/useOnScreen";
import { useWords } from "../../i18n/messages";
import { Link, Sharing } from "../../lib/live/watching";
import { OnScreen } from "../../lib/on-screen";
import { LiveMap } from "../live/LiveMap";
import { PeopleList } from "../live/PeopleList";
import { ShareLocation } from "../live/ShareLocation";
import { SharingStrip } from "../live/SharingStrip";

/** Who is where, on a map and in a list, and whether that is still so. */
function Everyone({
  isDay,
  link,
  people,
  place,
}: {
  isDay: boolean;
  link: Link;
  people: readonly LivePerson[];
  place: Point | null;
}) {
  const t = useWords();
  const hasMap = useHasMap();
  const now = useNow();
  const isSomeoneThere = people.length > 0;
  return (
    <>
      {/* Google bills each map, and learns who looks: only once there is
          someone on it. */}
      {hasMap && isSomeoneThere ? (
        <LiveMap now={now} people={people} place={place} />
      ) : null}
      {/* Before the day, nobody expects anyone to be there. */}
      {isDay || isSomeoneThere ? (
        <PeopleList now={now} people={people} place={place} />
      ) : null}
      {Link.$is("Lost")(link) ? (
        <p className="text-secondary text-sm" role="status">
          {t("live.lost")}
        </p>
      ) : null}
    </>
  );
}

/** Where people are on the day, as they move: each one's own choice. */
export function LiveLocations({
  canShare,
  isDay,
  sortie: { shareToken, locationLat: lat, locationLng: lng },
}: {
  /** Only who is on the sortie. Anyone with the link can look. */
  canShare: boolean;
  /** Whether finding each other is what there is to do now. */
  isDay: boolean;
  sortie: Pick<Sortie, "locationLat" | "locationLng" | "shareToken">;
}) {
  const t = useWords();
  const hostRef = useRef<HTMLDivElement>(null);
  const onScreen = useOnScreen(hostRef);
  const { people, link, sharing, start, stop } = useLivePositions(
    shareToken,
    !OnScreen.$is("Unseen")(onScreen),
  );
  const place = lat === null || lng === null ? null : { lat, lng };
  const isSharing = Sharing.$is("On")(sharing);

  useEffect(() => {
    if (!canShare) stop();
  }, [canShare, stop]);

  return (
    <div ref={hostRef}>
      <StudioPanel
        icon={<Navigation />}
        aside={isSharing ? <StudioLight state="running" /> : null}
        label={t("live.title")}
      >
        <Everyone isDay={isDay} link={link} people={people} place={place} />
        {canShare ? (
          <ShareLocation
            isNext={isDay}
            onStart={start}
            onStop={stop}
            sharing={sharing}
          />
        ) : null}
      </StudioPanel>
      {isSharing && OnScreen.$is("Away")(onScreen) ? (
        <SharingStrip onStop={stop} />
      ) : null}
    </div>
  );
}
