import type { ReactNode } from "react";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioContextMenu } from "@shikanime-studio/design";
import { useGallery } from "../../hooks/photos/useGallery";
import {
  PhotoAttribute,
  usePhotoItems,
} from "../../hooks/photos/usePhotoItems";
import { useWords } from "../../i18n/messages";
import { pickAtom } from "../../lib/photos/chosen-atoms";
import { chosenAtom } from "../../lib/ui-atoms";

interface PhotoMenuProps {
  /** Opens the photo, where that is somewhere else. */
  onOpen?: (() => void) | undefined;
  children: ReactNode;
}

/**
 * A right click on a photo goes to it, and offers what can be done with it. On
 * one of those chosen together, it is for all of them.
 */
export function PhotoMenu({ onOpen, children }: PhotoMenuProps) {
  const t = useWords();
  const { files, selectedIndex } = useGallery();
  const chosen = useAtomValue(chosenAtom);
  const pick = useAtomSet(pickAtom);
  const items = usePhotoItems(onOpen);
  const aim = (pressed: Element) => {
    const name = pressed
      .closest(`[${PhotoAttribute}]`)
      ?.getAttribute(PhotoAttribute);
    const index = files.findIndex((file) => file.name === name);
    if (index < 0) return false;
    const isAimed = chosen.has(files[index]!.name);
    if (!isAimed && (chosen.size > 0 || index !== selectedIndex))
      pick({ index });
    return true;
  };
  return (
    <StudioContextMenu
      isFilling
      label={t("photos.more")}
      items={items}
      aim={aim}
      // It chooses several.
      finger="ignored"
    >
      {children}
    </StudioContextMenu>
  );
}
