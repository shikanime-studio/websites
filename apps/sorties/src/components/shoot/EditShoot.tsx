import type { SortieDetail } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { usePageForm } from "../../hooks/usePageForm";
import { useWords } from "../../i18n/messages";
import { ShootEditor } from "../cast/ShootEditor";

/** A button that gives way to the editor until it is done. */
export function EditShoot({ sortie }: { sortie: SortieDetail }) {
  const t = useWords();
  const { form, open } = usePageForm();
  return form === "cast" ? (
    <ShootEditor
      onDone={() => {
        open(null);
      }}
      sortie={sortie}
    />
  ) : (
    <div>
      <Button
        label={t("cast.edit")}
        onClick={() => {
          open("cast");
        }}
        size="sm"
        variant="secondary"
      />
    </div>
  );
}
