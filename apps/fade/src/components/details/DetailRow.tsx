import type { Details } from "@shikanime-studio/images";
import type { DetailField } from "../../lib/details/fields";
import { MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Spinner } from "@astryxdesign/core/Spinner";
import { useState } from "react";
import { useChangeDetails } from "../../hooks/details/useChangeDetails";
import { useWords } from "../../i18n/messages";
import { placeOf } from "../../lib/details/place-text";
import { DetailText } from "./DetailText";
import { MapKey } from "./MapKey";
import { PlaceOnMap } from "./PlaceOnMap";

interface DetailRowProps {
  details: Details;
  field: DetailField;
}

/** One thing that a photo says, and the field to change it in its place. */
export function DetailRow({ details, field }: DetailRowProps) {
  const t = useWords();
  const [isMapOpen, setIsMapOpen] = useState(false);
  const { change, typed } = useChangeDetails(field, details);
  const label = t(field.label);
  const text = typed ?? field.textOf(details);
  return (
    <>
      <MetadataListItem label={label}>
        <div className="relative flex min-w-0 flex-wrap items-baseline gap-x-3 pr-5">
          <DetailText
            field={field}
            label={label}
            text={text}
            onChange={change}
          />
          {field.key === "place" && (
            <MapKey
              isOpen={isMapOpen}
              place={placeOf(text)}
              onToggle={() => setIsMapOpen(!isMapOpen)}
            />
          )}
          <span className="absolute top-0.5 right-0" role="status">
            {typed !== undefined && (
              <Spinner aria-label={t("details.writing")} size="sm" />
            )}
          </span>
        </div>
      </MetadataListItem>
      {isMapOpen && (
        // Below the label too: a map needs all of the width.
        <dd className="col-span-full m-0">
          <PlaceOnMap place={placeOf(text)} onPick={change} />
        </dd>
      )}
    </>
  );
}
