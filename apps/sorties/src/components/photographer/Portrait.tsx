/** Their picture, or the first letter of their name. */
export function Portrait({
  image,
  name,
}: {
  image: string | null;
  name: string;
}) {
  return image ? (
    <img
      alt={name}
      className="border-border size-20 border object-cover"
      src={image}
    />
  ) : (
    <span className="bg-muted border-border flex size-20 items-center justify-center border text-2xl font-semibold">
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
