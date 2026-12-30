import type { Release, ReleasedPhoto } from "../../lib/releases/releases";
import { useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import {
  releasableAtom,
  releasePictureAtom,
} from "../../lib/releases/release-atoms";

/** The photos of a release, as they looked in it. */
export function ReleasePhotos({ release }: { release: Release }) {
  const t = useWords();
  return (
    <ul
      aria-label={t("release.photos")}
      className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3"
    >
      {release.photos.map((photo) => (
        <ReleasePhoto key={photo.id} photo={photo} />
      ))}
    </ul>
  );
}

function ReleasePhoto({ photo }: { photo: ReleasedPhoto }) {
  const t = useWords();
  const isThere = useAtomValue(releasableAtom).has(photo.id);
  return (
    <li className="flex min-w-0 flex-col gap-1">
      <div className="bg-muted flex aspect-square items-center justify-center overflow-hidden">
        {isThere ? (
          <ReleasePicture photo={photo} />
        ) : (
          <Caption>{t("release.photoGone")}</Caption>
        )}
      </div>
      <span className="text-secondary truncate text-xs">{photo.name}</span>
    </li>
  );
}

function ReleasePicture({ photo }: { photo: ReleasedPhoto }) {
  const t = useWords();
  const result = useAtomValue(releasePictureAtom(photo));
  if (AsyncResult.isInitial(result)) {
    return <Caption>{t("release.drawing")}</Caption>;
  }
  const url = AsyncResult.getOrElse(result, () => null);
  return url ? (
    <img alt={photo.name} className="h-full w-full object-contain" src={url} />
  ) : (
    <Caption>{t("release.undrawn")}</Caption>
  );
}

function Caption({ children }: { children: string }) {
  return (
    <span className="text-secondary p-2 text-center text-xs">{children}</span>
  );
}
