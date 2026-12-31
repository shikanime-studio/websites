/** Says what the orange of a graph stands for. */
export function BadMark({ label }: { label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden className="bg-accent-bg h-2 w-2" />
      {label}
    </span>
  );
}
