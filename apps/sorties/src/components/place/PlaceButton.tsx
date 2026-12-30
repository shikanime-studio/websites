import type { SharedSortie } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { usePageForm } from "../../hooks/usePageForm";
import { useWords } from "../../i18n/messages";
import { PlaceEditor } from "./PlaceEditor";

/** A button that gives way to the editor of the place until it is done. */
export function PlaceButton({
  sortie,
}: {
  sortie: Pick<
    SharedSortie,
    "locationLat" | "locationLng" | "locationName" | "shareToken"
  >;
}) {
  const t = useWords();
  const { form, open } = usePageForm();
  const { locationName, locationLat, locationLng, shareToken } = sortie;
  return form === "place" ? (
    <div className="w-full">
      <PlaceEditor
        initial={
          locationName
            ? { label: locationName, lat: locationLat, lon: locationLng }
            : null
        }
        onDone={() => {
          open(null);
        }}
        token={shareToken}
      />
    </div>
  ) : (
    <Button
      label={t(locationName ? "place.change" : "place.add")}
      onClick={() => {
        open("place");
      }}
      size="sm"
      variant="secondary"
    />
  );
}
