/**
 * The line of a curve. It has a dark edge, to be seen on every color behind it.
 */
export function PlotLine({ path, color }: { path: string; color: string }) {
  return (
    <>
      <path d={path} stroke="black" strokeWidth={3.5} fill="none" />
      <path d={path} stroke={color} strokeWidth={1.5} fill="none" />
    </>
  );
}
