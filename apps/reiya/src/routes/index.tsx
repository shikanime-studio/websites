import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { StudioHero, StudioKicker } from "@shikanime-studio/design";
import * as stylex from "@stylexjs/stylex";
import { createFileRoute, Link } from "@tanstack/react-router";

const styles = stylex.create({
  lead: { maxWidth: "36rem" },
});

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

/** Shown while the database has no categories yet. */
const FALLBACK_CATEGORIES: Array<CategoryRow> = [
  { id: 1, name: "Stickers", icon: "🏷️" },
  { id: 2, name: "Prints", icon: "🎨" },
  { id: 3, name: "Mugs", icon: "☕" },
];

function HomePage() {
  const rows = Route.useLoaderData();
  const categories = rows.length > 0 ? rows : FALLBACK_CATEGORIES;

  return (
    <div>
      <StudioHero>
        <h1 className="studio-display">
          Find merch and artists&#8288;—without the algorithm.
        </h1>
        <Text size="lg" textWrap="balance" xstyle={styles.lead}>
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

      <div className="studio-shell flex flex-col gap-16 py-12 sm:gap-20 sm:py-16">
        <section className="flex flex-col gap-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="studio-label">Browse by category</h2>
            <Link
              to="/explore"
              className="text-accent text-sm font-medium hover:underline"
            >
              Explore all →
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {categories.map((category) => (
              <Link
                key={category.id}
                to="/explore"
                className="border-border hover:border-primary inline-flex items-center gap-2 border px-3.5 py-2 text-sm transition-colors"
              >
                <span className="text-base leading-none">{category.icon}</span>
                {category.name}
              </Link>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-6">
          <StudioKicker>How it works</StudioKicker>
          <h2 className="studio-title">Explore → Follow → Plan</h2>
          <p className="text-secondary max-w-xl text-base">
            Lightweight browsing for fans, and a clean home for artists.
          </p>
          <Cells
            cells={[
              {
                label: "01",
                title: "Explore",
                body: "Merch, artists, and events in one place.",
              },
              {
                label: "02",
                title: "Follow",
                body: "Save creators and characters you want to revisit.",
              },
              {
                label: "03",
                title: "Plan",
                body: "Find what's available and where to get it.",
              },
            ]}
          />
        </section>

        <section id="for-artists" className="flex scroll-mt-16 flex-col gap-6">
          <StudioKicker>For artists & circles</StudioKicker>
          <h2 className="studio-title max-w-2xl">
            Be discoverable without feeding an algorithm.
          </h2>
          <p className="text-secondary max-w-xl text-base">
            Make it easy for fans to find you, your merch, and your con
            schedule.
          </p>
          <Cells
            cells={[
              {
                title: "Artist-friendly",
                body: "Simple pages that load fast and read well.",
              },
              {
                title: "Convention-first",
                body: "Built for real booths, weekends, and small drops.",
              },
              {
                title: "Built in public",
                body: "Tell us what would actually make this useful for you.",
              },
            ]}
          />
        </section>

        <section className="border-border flex flex-wrap items-end justify-between gap-6 border-t pt-8">
          <div className="flex flex-col gap-3">
            <h2 className="studio-title">Ready to browse?</h2>
            <p className="text-secondary max-w-2xl text-base">
              Start in Explore, then come back when you need something new to
              draw, buy, or find for your next con.
            </p>
          </div>
          <Button
            href="/explore"
            label="Go to Explore"
            size="lg"
            variant="primary"
          />
        </section>
      </div>
    </div>
  );
}

interface Cell {
  label?: string;
  title: string;
  body: string;
}

function Cells({ cells }: { cells: Array<Cell> }) {
  return (
    <div className="studio-grid">
      {cells.map(({ label, title, body }) => (
        <div className="studio-cell" key={title}>
          {label ? <span className="studio-label">{label}</span> : null}
          <h3 className="studio-heading text-xl">{title}</h3>
          <p className="text-secondary text-sm">{body}</p>
        </div>
      ))}
    </div>
  );
}
