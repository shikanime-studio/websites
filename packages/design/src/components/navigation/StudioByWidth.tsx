import type { ReactNode } from "react";

/**
 * A key with its words, and on a phone its icon alone. The style sheet picks
 * one, so a page made on the server is right before its scripts run.
 */
export function StudioByWidth({
  children,
}: {
  children: (isIconOnly: boolean) => ReactNode;
}) {
  return (
    <>
      <span className="studio-from-tablet">{children(false)}</span>
      <span className="studio-on-phone">{children(true)}</span>
    </>
  );
}
