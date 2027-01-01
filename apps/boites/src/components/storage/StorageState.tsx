import { Banner } from "@astryxdesign/core/Banner";
import { StudioContentLoading } from "@shikanime-studio/design";
import { Loaded } from "@shikanime-studio/foundation/loading/loaded";
import { NotLoaded } from "@shikanime-studio/foundation/loading/not-loaded";
import { useSearch } from "@tanstack/react-router";
import { useWords } from "../../i18n/messages";
import { wordsFor } from "../../lib/failures";
import { placesAtom } from "../../lib/storage/places-atoms";
import { PlacesView } from "./PlacesView";

/** Where new files go now, once the server said so. */
export function StorageState() {
  const t = useWords();
  const { google } = useSearch({ strict: false });
  return (
    <div className="flex flex-col items-start gap-3">
      {google === "refused" ? (
        <Banner status="warning" title={t("storage.refused")} />
      ) : null}
      <Loaded
        atom={placesAtom}
        failed={(unread) => <NotLoaded {...unread} own={wordsFor(t)} />}
        waiting={<StudioContentLoading />}
      >
        {(places) => <PlacesView places={places} />}
      </Loaded>
    </div>
  );
}
