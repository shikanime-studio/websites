import { useAtomValue } from "@effect/atom-react";
import { StudioPicture, StudioPictureLoading } from "@shikanime-studio/design";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { pictureUrlAtom } from "../../lib/backdrops/picture-atoms";

/** A picture that edits or effects draw with, small. */
export function PictureThumb({
  id,
  name,
}: {
  readonly id: string;
  /** What it is, for who can't see it. */
  readonly name: string;
}) {
  const url = useAtomValue(pictureUrlAtom(id));
  if (AsyncResult.isFailure(url) && !url.waiting) return null;
  return (
    <div className="border-border h-10 w-14 shrink-0 overflow-hidden rounded border">
      {AsyncResult.isSuccess(url) ? (
        <StudioPicture
          alt={name}
          className="h-full w-full object-cover"
          src={url.value}
        />
      ) : (
        <StudioPictureLoading />
      )}
    </div>
  );
}
