import { useNavigate, useSearch } from "@tanstack/react-router";

/**
 * How a page is looked at, such as its tab, filter or order, kept in the
 * address under `name`. A change takes the place of the one before, so going
 * back leaves the page instead of going through every choice. `null` is the
 * usual view, and is not written.
 *
 * The route has to let `name` through its `validateSearch`.
 */
export function useViewInAddress(name: string) {
  const navigate = useNavigate();
  const search: Record<string, unknown> = useSearch({ strict: false });
  const value = search[name];

  const show = (next: string | null) =>
    void navigate({
      to: ".",
      search: (current: Record<string, unknown>) => ({
        ...current,
        [name]: next ?? undefined,
      }),
      replace: true,
      resetScroll: false,
      // A window that is open still knows where it was opened.
      state: true,
    });

  return [typeof value === "string" ? value : null, show] as const;
}
