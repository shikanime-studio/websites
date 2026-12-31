/** A picture in several sizes, as `sizedPictures` makes them. */
export interface Picture {
  /** By format, the addresses with their widths. */
  readonly sources: Readonly<Record<string, string>>;
  /** The widest, for a browser that knows no other. */
  readonly img: {
    readonly src: string;
    readonly w: number;
    readonly h: number;
  };
}

/** A picture of the game, which says nothing that the text doesn't. */
export function Scene({
  picture: { sources, img },
  sizes,
  className,
  isFirst = false,
}: {
  picture: Picture;
  /** How wide it is shown, for the browser to choose a file. */
  sizes: string;
  className?: string;
  /** Whether it is what one sees first, and so is not to wait. */
  isFirst?: boolean;
}) {
  return (
    <picture>
      {Object.entries(sources).map(([format, files]) => (
        <source
          key={format}
          sizes={sizes}
          srcSet={files}
          type={`image/${format}`}
        />
      ))}
      {/* eslint-disable-next-line studio/loading-picture -- It is the ground that
          words stand on, and a ring would turn behind them. */}
      <img
        alt=""
        className={className}
        decoding="async"
        fetchPriority={isFirst ? "high" : undefined}
        height={img.h}
        loading={isFirst ? "eager" : "lazy"}
        src={img.src}
        width={img.w}
      />
    </picture>
  );
}
