import type { CSSProperties, ImgHTMLAttributes, ReactNode } from "react";
import { markOf } from "../../picture/picture";
import { usePicture } from "../../picture/usePicture";
import { Icon } from "../icons/Icon";

export interface StudioPictureProps extends Omit<
  ImgHTMLAttributes<HTMLImageElement>,
  "alt" | "children" | "height" | "src" | "width"
> {
  src: string;
  /** What is on it, or an empty text where the words beside it say so. */
  alt: string;
  /** Its own size, which keeps its room before it is there. */
  width?: number | undefined;
  height?: number | undefined;
  /** Stands there when it can't be shown. By default, a broken picture. */
  fallback?: ReactNode;
}

type Room = CSSProperties & {
  "--studio-picture-width"?: string;
  "--studio-picture-ratio"?: string;
};

const roomFor = ({
  width,
  height,
}: Pick<StudioPictureProps, "width" | "height">): Room => ({
  ...(width && { "--studio-picture-width": `${width}px` }),
  ...(width && height && { "--studio-picture-ratio": `${width} / ${height}` }),
});

/**
 * A picture, with a ring in its place until it is there. `className` and
 * `style` are for that place, and `object-fit` goes on to the picture.
 */
export function StudioPicture({
  src,
  alt,
  width,
  height,
  fallback,
  className = "",
  style,
  ...props
}: StudioPictureProps) {
  const { picture, ref, onLoad, onError } = usePicture(src);
  return (
    <span
      className={`studio-picture ${className}`}
      data-picture={markOf(picture)}
      style={{ ...roomFor({ width, height }), ...style }}
    >
      {picture._tag === "Failed" ? (
        (fallback ?? <Broken alt={alt} />)
      ) : (
        <img
          key={src}
          {...props}
          alt={alt}
          height={height}
          onError={onError}
          onLoad={onLoad}
          ref={ref}
          src={src}
          width={width}
        />
      )}
    </span>
  );
}

/** In place of a picture that can't be shown. */
function Broken({ alt }: { alt: string }) {
  const said = alt ? { role: "img", "aria-label": alt } : {};
  return (
    <span className="studio-picture__broken" {...said}>
      <Icon>
        <path d="M2 11V3.5h9.5M14 5v7.5H4.5M2 11l3-3 2 2M1.5 1.5l13 13" />
      </Icon>
    </span>
  );
}
