import { StudioLight, StudioPanel } from "@shikanime-studio/design";
import { useLiveLocations } from "../../hooks/useLiveLocations";
import { useWords } from "../../i18n/messages";
import { LocationList } from "./LocationList";
import { ShareLocation } from "./ShareLocation";

/** Where people are on the day: each one's choice, for everyone with the link. */
export function LiveLocations({
  canShare,
  myName,
  token,
}: {
  canShare: boolean;
  myName: string | null;
  token: string;
}) {
  const t = useWords();
  const { locations, isSharing, error, start, stop } = useLiveLocations(
    token,
    myName,
  );
  return (
    <StudioPanel
      aside={isSharing ? <StudioLight state="running" /> : null}
      label={t("live.title")}
    >
      <LocationList locations={locations} />
      {canShare ? (
        <ShareLocation
          error={error}
          isSharing={isSharing}
          onStart={start}
          onStop={stop}
        />
      ) : null}
    </StudioPanel>
  );
}
