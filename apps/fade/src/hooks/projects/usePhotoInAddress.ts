import { useAtom, useAtomValue } from "@effect/atom-react";
import { useEffect } from "react";
import { openedProjectAtom } from "../../lib/projects/project-atoms";
import { selectedNameAtom } from "../../lib/ui-atoms";
import { useFollowed } from "../useFollowed";

/** The photo on screen in the address, by its id in the project. */
export function usePhotoInAddress() {
  const project = useAtomValue(openedProjectAtom);
  const [name, select] = useAtom(selectedNameAtom);
  const photos = project?.photos ?? [];
  // Another tab may have chosen a photo of another project.
  const onScreen =
    photos.find((one) => one.name === name) ??
    photos.find((one) => one.name === project?.shown);
  const wanted = onScreen?.name;
  useEffect(() => {
    if (wanted !== undefined && wanted !== name) select(wanted);
  }, [name, select, wanted]);

  useFollowed({
    part: "photo",
    shown: onScreen?.id,
    isKnown: (asked) => photos.some(({ id }) => id === asked),
    show: (asked) => {
      const photo = photos.find(({ id }) => id === asked);
      if (photo && photo.name !== name) select(photo.name);
    },
  });
}
