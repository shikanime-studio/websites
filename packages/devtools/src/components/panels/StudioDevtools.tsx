import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

/** A build has `false` here, and so leaves the import out. */
const Panels = import.meta.env.DEV
  ? lazy(async () => ({ default: (await import("./Panels")).Panels }))
  : null;

/** The panels of the libraries that every app uses, in development only. */
export function StudioDevtools() {
  if (!Panels) return null;
  return (
    <ClientOnly>
      <Suspense>
        <Panels />
      </Suspense>
    </ClientOnly>
  );
}
