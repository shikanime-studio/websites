import type { Details } from "@shikanime-studio/images";
import type { DetailField } from "../../lib/details/fields";
import { MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Spinner } from "@astryxdesign/core/Spinner";
import { StudioInlineField, StudioLeavingLink } from "@shikanime-studio/design";
import { useState } from "react";
import { useChangeDetails } from "../../hooks/details/useChangeDetails";
import { useWords } from "../../i18n/messages";
import { PAGE_POLICY } from "../../lib/config";
import { mapOf } from "../../lib/details/place-text";
import { DetailValue } from "./DetailValue";

interface DetailRowProps {
  details: Details;
  field: DetailField;
}

/** One thing that a photo says, and the field to change it in its place. */
export function DetailRow({ details, field }: DetailRowProps) {
  const t = useWords();
  const [isEditing, setIsEditing] = useState(false);
  const { change, typed } = useChangeDetails(field, details);
  const { key, isLong = false, textOf } = field;
  const label = t(field.label);
  const text = typed ?? textOf(details);
  const { line, lines, text: longest } = PAGE_POLICY.details;
  return (
    <MetadataListItem label={label}>
      <div className="relative flex min-w-0 flex-wrap items-baseline gap-x-3 pr-5">
        {isEditing ? (
          <StudioInlineField
            label={label}
            value={text}
            lines={isLong ? lines : 1}
            maxLength={isLong || key === "keywords" ? longest : line}
            type={key === "takenAt" ? "datetime-local" : "text"}
            onKeep={change}
            onLeave={() => setIsEditing(false)}
          />
        ) : (
          <DetailValue
            field={field}
            label={label}
            text={text}
            onEdit={() => setIsEditing(true)}
          />
        )}
        {key === "place" && details.place && !isEditing && (
          <span className="text-sm">
            <StudioLeavingLink href={mapOf(details.place)} target="_blank">
              {t("details.map")}
            </StudioLeavingLink>
          </span>
        )}
        <span className="absolute top-0.5 right-0" role="status">
          {typed !== undefined && (
            <Spinner aria-label={t("details.writing")} size="sm" />
          )}
        </span>
      </div>
    </MetadataListItem>
  );
}
