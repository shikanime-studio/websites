import type { SearchEntry } from "../../lib/workspace/search-entry";
import { Image } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { useGallery } from "../photos/useGallery";
import { useWhereabouts } from "../pointing/useWhereabouts";

/** The photos of the folder, by their names. */
export function usePhotoEntries(): readonly SearchEntry[] {
  const t = useWords();
  const { files, selectFile } = useGallery();
  const where = useWhereabouts();
  return files.map(({ name }, index) => ({
    id: `photo:${name}`,
    ...{ group: t("photos"), label: name, isSearchedOnly: true },
    icon: Image,
    where: where.photo(name),
    run: () => selectFile(index),
  }));
}
