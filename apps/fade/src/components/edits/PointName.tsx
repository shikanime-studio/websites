import type { KeyboardEvent, ReactNode } from "react";
import type { GradingPoint } from "../../lib/edits/grading-points";
import { StudioEditableText } from "@shikanime-studio/design";
import { usePointName } from "../../hooks/edits/usePointName";
import { useWords } from "../../i18n/messages";
import { LongestPointName } from "../../lib/edits/edit-commands";
import { PointMenu } from "./PointMenu";

interface PointNameProps {
  module: string;
  point: GradingPoint;
  name: string;
  /** How the name looks. */
  children: ReactNode;
}

/**
 * The name of a point or a wheel, which a double click changes, or Enter. A
 * right click, or a finger that stays, offers that and to take it away.
 */
export function PointName({ module, point, name, children }: PointNameProps) {
  const t = useWords();
  const { isEditing, setIsEditing, rename } = usePointName(module, point.param);
  const press = (event: KeyboardEvent) => {
    if (!["Enter", "F2", " "].includes(event.key)) return;
    event.preventDefault();
    setIsEditing(true);
  };
  return (
    // As high as a finger needs, without more room between the sliders.
    <div className="min-w-0 pointer-coarse:-my-2.5">
      <PointMenu {...{ module, point, name }}>
        <StudioEditableText
          label={t("point.name")}
          value={name}
          maxLength={LongestPointName}
          isEditing={isEditing}
          onEditingChange={setIsEditing}
          onKeep={rename}
        >
          <span
            role="button"
            tabIndex={0}
            aria-label={t("point.change", { name })}
            className="pointer-coarse:inline-block pointer-coarse:leading-10"
            onKeyDown={press}
            // A screen reader presses it once. A mouse does that by accident.
            onClick={({ detail }) => detail === 0 && setIsEditing(true)}
          >
            {children}
          </span>
        </StudioEditableText>
      </PointMenu>
    </div>
  );
}
