import type { DetailField } from "../../lib/details/fields";
import { StudioInlineField } from "@shikanime-studio/design";
import { useState } from "react";
import { PAGE_POLICY } from "../../lib/config";
import { DetailValue } from "./DetailValue";

interface DetailTextProps {
  field: DetailField;
  label: string;
  text: string;
  onChange: (text: string) => void;
}

/** What a photo says, and once it is pressed the field to change it. */
export function DetailText({ field, label, text, onChange }: DetailTextProps) {
  const [isEditing, setIsEditing] = useState(false);
  const { key, isLong = false } = field;
  const { line, lines, text: longest } = PAGE_POLICY.details;
  return isEditing ? (
    <StudioInlineField
      label={label}
      value={text}
      lines={isLong ? lines : 1}
      maxLength={isLong || key === "keywords" ? longest : line}
      type={key === "takenAt" ? "datetime-local" : "text"}
      onKeep={onChange}
      onLeave={() => setIsEditing(false)}
    />
  ) : (
    <DetailValue
      field={field}
      label={label}
      text={text}
      onEdit={() => setIsEditing(true)}
    />
  );
}
