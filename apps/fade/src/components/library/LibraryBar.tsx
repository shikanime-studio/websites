import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { Info } from "lucide-react";
import { useEffect } from "react";
import { useDetails } from "../../hooks/library/useDetails";
import { useHasRoom } from "../../hooks/useHasRoom";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { editedKeysAtom } from "../../lib/library/edited-atoms";
import { hiddenCountAtom, shownFilesAtom } from "../../lib/library/shown-atoms";
import { editsSavedAtom } from "../../lib/ui-atoms";
import { AddToProject } from "../projects/AddToProject";
import { ShareProject } from "../sharing/ShareProject";
import { PhotosTrouble } from "../troubles/PhotosTrouble";
import { FilterKey } from "./FilterKey";
import { FilterMenu } from "./FilterMenu";
import { OrderMenu } from "./OrderMenu";
import { ViewTabs } from "./ViewTabs";
import { WayMenu } from "./WayMenu";

/** The least width in which its buttons have names beside the four views. */
const RoomForNames = 820;

/** Over all photos: which are shown, in which order, and adding more. */
export function LibraryBar() {
  const t = useWords();
  const isPhone = useIsPhone();
  const [ref, hasNames] = useHasRoom(RoomForNames);
  const count = useAtomValue(shownFilesAtom).length;
  const hidden = useAtomValue(hiddenCountAtom);
  const lookForEdits = useAtomSet(editedKeysAtom);
  const saves = useAtomValue(editsSavedAtom);
  // Photos may have got edits since someone was here, and the last edit is saved
  // a moment after they came.
  useEffect(() => lookForEdits("again"), [lookForEdits, saves]);
  if (count + hidden === 0) return null;

  return (
    <div
      ref={ref}
      role="group"
      aria-label={t("library.bar")}
      className="bg-surface border-border flex shrink-0 items-center gap-1 border-b px-2 py-1"
    >
      <div className="min-w-0 flex-1">
        <ViewTabs />
      </div>
      <PhotosTrouble isShort={isPhone} />
      <WayMenu hasName={hasNames} />
      {isPhone ? <FilterMenu /> : <FilterKey />}
      {/* A phone has the order in the filter, and no panels for the details. */}
      {isPhone ? <DetailsButton /> : <OrderMenu />}
      <ShareProject hasName={hasNames} />
      <AddToProject hasName={hasNames} />
      <span role="status" className="sr-only">
        {hidden > 0
          ? t("library.countOf", { count, of: count + hidden })
          : t("photos.count", { count })}
      </span>
    </div>
  );
}

function DetailsButton() {
  const t = useWords();
  const { isOpen, toggle } = useDetails();
  return (
    <StudioIconButton
      aria-expanded={isOpen}
      icon={<Info aria-hidden className="h-4 w-4" />}
      label={t("details")}
      onClick={toggle}
      size="sm"
      variant={isOpen ? "secondary" : "ghost"}
    />
  );
}
