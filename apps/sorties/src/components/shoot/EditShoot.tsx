import type { SortieDetail } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { ShootEditor } from "../cast/ShootEditor";

/** A button that gives way to the editor until it is done. */
export function EditShoot({ sortie }: { sortie: SortieDetail }) {
  const t = useWords();
  const [isEditing, setIsEditing] = useState(false);
  return isEditing ? (
    <ShootEditor
      onDone={() => {
        setIsEditing(false);
      }}
      sortie={sortie}
    />
  ) : (
    <div>
      <Button
        label={t("cast.edit")}
        onClick={() => {
          setIsEditing(true);
        }}
        size="sm"
        variant="secondary"
      />
    </div>
  );
}
