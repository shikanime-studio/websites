import type { Sortie } from "../../lib/types";
import { StudioLight, StudioPanel } from "@shikanime-studio/design";
import { useEffect, useRef } from "react";
import { useHasMap } from "../../hooks/useHasMap";
import { useLivePositions } from "../../hooks/useLivePositions";
import { useNow } from "../../hooks/useNow";
import { useOnScreen } from "../../hooks/useOnScreen";
import { useWords } from "../../i18n/messages";
import { LiveMap } from "../live/LiveMap";
import { PeopleList } from "../live/PeopleList";
import { ShareLocation } from "../live/ShareLocation";
import { SharingStrip } from "../live/SharingStrip";

/** Where people are on the day, as they move: each one's own choice. */
export function LiveLocations({
  canShare,
  sortie: { shareToken, locationLat: lat, locationLng: lng },
}: {
  /** Only who is on the sortie. Anyone with the link can look. */
  canShare: boolean;
  sortie: Pick<Sortie, "locationLat" | "locationLng" | "shareToken">;
}) {
  const t = useWords();
  const hostRef = useRef<HTMLDivElement>(null);
  const onScreen = useOnScreen(hostRef);
  const hasMap = useHasMap();
  const now = useNow();
  const { people, link, sharing, start, stop } = useLivePositions(
    shareToken,
    onScreen !== "unseen",
  );
  const place = lat === null || lng === null ? null : { lat, lng };
  const isSharing = sharing === "on";

  useEffect(() => {
    if (!canShare) stop();
  }, [canShare, stop]);

  return (
    <div ref={hostRef}>
      <StudioPanel
        aside={isSharing ? <StudioLight state="running" /> : null}
        label={t("live.title")}
      >
        {/* Google bills each map, and learns who looks: only once there is
            someone on it. */}
        {hasMap && people.length > 0 ? (
          <LiveMap now={now} people={people} place={place} />
        ) : null}
        <PeopleList now={now} people={people} place={place} />
        {link === "lost" ? (
          <p className="text-secondary text-sm" role="status">
            {t("live.lost")}
          </p>
        ) : null}
        {canShare ? (
          <ShareLocation onStart={start} onStop={stop} sharing={sharing} />
        ) : null}
      </StudioPanel>
      {isSharing && onScreen === "away" ? <SharingStrip onStop={stop} /> : null}
    </div>
  );
}
