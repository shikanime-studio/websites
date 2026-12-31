import type { ReactNode } from "react";

/** Marks a link on the page by its id, for the search to point at. */
export const LinkAttribute = "data-link";

interface LinkRowProps {
  /** What the link is known by. */
  id: string;
  name: ReactNode;
  about: ReactNode;
  /** What can be done with it, under the thumb on a phone. */
  actions: ReactNode;
  children?: ReactNode;
}

/** One link in a list: what it is, and what can be done with it. */
export function LinkRow({ id, name, about, actions, children }: LinkRowProps) {
  return (
    <div
      {...{ [LinkAttribute]: id }}
      className="border-border flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b py-2"
    >
      <span className="flex min-w-0 grow basis-44 flex-col">
        <span className="truncate text-sm">{name}</span>
        <span className="text-secondary flex flex-wrap items-center gap-x-3 text-xs">
          {about}
        </span>
      </span>
      <span className="ml-auto flex shrink-0 items-center">{actions}</span>
      {children}
    </div>
  );
}
