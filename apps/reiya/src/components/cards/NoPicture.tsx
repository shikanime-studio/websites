interface NoPictureProps {
  title: string;
  /** How tall it is beside its width. */
  className: string;
}

/** Stands in for the picture of a card that has none: its title. */
export function NoPicture({ title, className }: NoPictureProps) {
  return (
    <div
      aria-label={title}
      className={`flex w-full items-end overflow-hidden border border-border bg-surface p-4 ${className}`}
      role="img"
    >
      <span
        aria-hidden="true"
        className="studio-heading line-clamp-3 text-2xl break-words text-primary"
      >
        {title}
      </span>
    </div>
  );
}
