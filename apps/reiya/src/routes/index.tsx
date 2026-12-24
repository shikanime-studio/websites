import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { StudioHero } from "@shikanime-studio/design";
import { createFileRoute, Link } from "@tanstack/react-router";

interface CategoryRow {
  id: number;
  name: string;
  icon: string | null;
}

const rpcFetch = async <T,>(tag: string): Promise<T> => {
  if (import.meta.env.SSR) {
    const { getCategoriesRows, getSessionUserFor } =
      await import("../rpc/handlers");
    const headers = new Headers();
    const value =
      tag === "getCategories"
        ? await getCategoriesRows()
        : await getSessionUserFor(headers);
    return value as T;
  }
  const res = await fetch("/rpc", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify([{ _tag: "Request", id: 1, tag, payload: undefined }]),
  });
  const batch: unknown = await res.json();
  const exit = (batch as Array<{ exit?: { value?: unknown } }>)[0]?.exit;
  return exit?.value as T;
};

export const Route = createFileRoute("/")({
  loader: () => rpcFetch<Array<CategoryRow>>("getCategories"),
  component: HomePage,
});

function HomePage() {
  const featuredCategories = Route.useLoaderData();

  return (
    <div>
      <StudioHero>
        <Heading level={1} type="display-1" className="max-w-2xl text-balance">
          Find merch and artists&#8288;—without the algorithm.
        </Heading>
        <Text size="lg" className="max-w-xl text-balance">
          Explore what creators are making, follow your favorites, and plan your
          next con haul.
        </Text>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Button href="/explore" label="Explore" size="lg" variant="primary" />
          <Button
            href="#for-artists"
            label="For artists"
            size="lg"
            variant="secondary"
          />
        </div>
      </StudioHero>

      <div className="studio-shell">
        <div className="flex flex-col gap-12 py-10 sm:gap-14 sm:py-14">
          <section>
            <div className="border-border-strong bg-card flex flex-col gap-4 border p-6">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-primary text-sm font-semibold">
                  Browse by category
                </h2>
                <Link
                  to="/explore"
                  className="text-accent text-sm font-semibold hover:underline"
                >
                  {" "}
                  Explore all →{" "}
                </Link>
              </div>
              <div className="flex flex-wrap gap-2">
                {featuredCategories.length > 0 ? (
                  featuredCategories.map((cat) => (
                    <Link
                      key={cat.id}
                      to="/explore"
                      className="border-border-strong bg-body text-secondary hover:bg-surface inline-flex items-center gap-2 border px-3.5 py-2 text-sm font-medium transition-colors"
                    >
                      <span className="text-base leading-none">{cat.icon}</span>
                      {cat.name}
                    </Link>
                  ))
                ) : (
                  <>
                    <Link
                      to="/explore"
                      className="border-border-strong bg-body text-secondary hover:bg-surface inline-flex items-center gap-2 border px-3.5 py-2 text-sm font-medium transition-colors"
                    >
                      <span className="text-base leading-none">🏷️</span>
                      Stickers
                    </Link>
                    <Link
                      to="/explore"
                      className="border-border-strong bg-body text-secondary hover:bg-surface inline-flex items-center gap-2 border px-3.5 py-2 text-sm font-medium transition-colors"
                    >
                      <span className="text-base leading-none">🎨</span>
                      Prints
                    </Link>
                    <Link
                      to="/explore"
                      className="border-border-strong bg-body text-secondary hover:bg-surface inline-flex items-center gap-2 border px-3.5 py-2 text-sm font-medium transition-colors"
                    >
                      <span className="text-base leading-none">☕</span>
                      Mugs
                    </Link>
                  </>
                )}
              </div>
            </div>
          </section>

          <section>
            <div className="grid items-start gap-6 lg:grid-cols-2 lg:gap-10">
              <div className="border-border-strong bg-card flex flex-col gap-6 border p-6 sm:p-8">
                <div className="flex flex-col gap-3">
                  <div className="text-primary text-xs font-semibold tracking-wide uppercase">
                    How it works
                  </div>
                  <h2 className="font-display text-2xl font-extrabold sm:text-3xl">
                    Explore → Follow → Plan
                  </h2>
                  <p className="text-secondary max-w-xl text-base">
                    Lightweight browsing for fans, and a clean home for artists.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="border-border bg-body flex flex-col gap-1 border p-4">
                    <div className="text-accent text-xl font-extrabold">①</div>
                    <div className="text-primary text-sm font-semibold">
                      Explore
                    </div>
                    <div className="text-secondary text-sm">
                      Merch, artists, and events in one place.
                    </div>
                  </div>
                  <div className="border-border bg-body flex flex-col gap-1 border p-4">
                    <div className="text-xl font-extrabold">②</div>
                    <div className="text-primary text-sm font-semibold">
                      Follow
                    </div>
                    <div className="text-secondary text-sm">
                      Save creators and characters you want to revisit.
                    </div>
                  </div>
                  <div className="border-border bg-body flex flex-col gap-1 border p-4">
                    <div className="text-accent text-xl font-extrabold">③</div>
                    <div className="text-primary text-sm font-semibold">
                      Plan
                    </div>
                    <div className="text-secondary text-sm">
                      Find what's available and where to get it.
                    </div>
                  </div>
                </div>
              </div>

              <section
                id="for-artists"
                className="border-border-strong bg-card flex scroll-mt-24 flex-col gap-6 border p-6 sm:p-8"
              >
                <div className="flex flex-col gap-3">
                  <div className="text-primary text-xs font-semibold tracking-wide uppercase">
                    For artists & circles
                  </div>
                  <h2 className="font-display text-2xl font-extrabold sm:text-3xl">
                    Be discoverable without feeding an algorithm.
                  </h2>
                  <p className="text-secondary max-w-xl text-base">
                    Make it easy for fans to find you, your merch, and your con
                    schedule.
                  </p>
                </div>

                <div className="grid gap-3">
                  <div className="border-border bg-body flex flex-col gap-1 border p-5">
                    <div className="text-primary text-sm font-semibold">
                      Artist-friendly
                    </div>
                    <div className="text-secondary text-sm">
                      Simple pages that load fast and read well.
                    </div>
                  </div>
                  <div className="border-border bg-body flex flex-col gap-1 border p-5">
                    <div className="text-primary text-sm font-semibold">
                      Convention-first
                    </div>
                    <div className="text-secondary text-sm">
                      Built for real booths, weekends, and small drops.
                    </div>
                  </div>
                  <div className="border-border bg-body flex flex-col gap-1 border p-5">
                    <div className="text-primary text-sm font-semibold">
                      Built in public
                    </div>
                    <div className="text-secondary text-sm">
                      Tell us what would actually make this useful for you.
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </section>

          <section>
            <div className="border-border-strong bg-card flex flex-col gap-6 border p-6 sm:p-8">
              <div className="flex flex-col gap-3">
                <h2 className="font-display text-2xl font-extrabold sm:text-3xl">
                  Ready to browse?
                </h2>
                <p className="text-secondary max-w-2xl text-base">
                  Start in Explore, then come back when you need something new
                  to draw, buy, or find for your next con.
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Button
                  href="/explore"
                  label="Go to Explore"
                  size="lg"
                  variant="primary"
                />
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
