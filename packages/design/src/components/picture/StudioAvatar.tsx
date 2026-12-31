import type { AvatarProps } from "@astryxdesign/core/Avatar";
import { Avatar } from "@astryxdesign/core/Avatar";
import { markOf } from "../../picture/picture";
import { usePicture } from "../../picture/usePicture";

export interface StudioAvatarProps extends Omit<AvatarProps, "ref" | "src"> {
  /** Their picture. Without one, or if it can't be shown, their initials do. */
  src?: string | null | undefined;
}

/** Someone's picture, with a ring in its place until it is there. */
export function StudioAvatar({ src, ...props }: StudioAvatarProps) {
  const { picture, ref, onLoad, onError } = usePicture(src);
  return (
    <Avatar
      {...props}
      {...(src && { src })}
      data-picture={markOf(picture)}
      // The picture inside belongs to Astryx, and its events stop there.
      onErrorCapture={onError}
      onLoadCapture={onLoad}
      ref={ref}
    />
  );
}
