import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { StudioHero, StudioKicker } from "@shikanime-studio/design";
import * as stylex from "@stylexjs/stylex";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useCategoryName } from "../hooks/useCategoryName";
import { useWords } from "../i18n/messages";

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
  const t = useWords();
  const categoryName = useCategoryName();
  const rows = Route.useLoaderData();
  const categories = rows.length > 0 ? rows : FALLBACK_CATEGORIES;

  return (
    <div>
      <StudioHero>
        <h1 className="studio-display">
          {t("home.title")}
        </h1>
        <Text size="lg" textWrap="balance" xstyle={styles.lead}>
          {t("home.lead")}
        </Text>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Button
            href="/explore"
            label={t("nav.explore")}
            size="lg"
            variant="primary"
          />
          <Button
            href="#for-artists"
            label={t("home.forArtists")}
            size="lg"
            variant="secondary"
          />
        </div>
      </StudioHero>

      <div className="studio-shell flex flex-col gap-16 py-12 sm:gap-20 sm:py-16">
        <section className="flex flex-col gap-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="studio-label">{t("home.browse")}</h2>
            <Link
              to="/explore"
              className="text-accent text-sm font-medium hover:underline"
            >
              {t("home.exploreAll")}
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
                {categoryName(category.name)}
              </Link>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-6">
          <StudioKicker>{t("home.how")}</StudioKicker>
          <h2 className="studio-title">{t("home.howTitle")}</h2>
          <p className="text-secondary max-w-xl text-base">
            {t("home.howLead")}
          </p>
          <Cells
            cells={[
              {
                title: t("nav.explore"),
                body: t("home.exploreBody"),
              },
              {
                title: t("home.follow"),
                body: t("home.followBody"),
              },
              {
                title: t("home.plan"),
                body: t("home.planBody"),
              },
            ]}
          />
        </section>

        <section id="for-artists" className="flex scroll-mt-16 flex-col gap-6">
          <StudioKicker>{t("home.circles")}</StudioKicker>
          <h2 className="studio-title max-w-2xl">
            {t("home.circlesTitle")}
          </h2>
          <p className="text-secondary max-w-xl text-base">
            {t("home.circlesLead")}
          </p>
          <Cells
            cells={[
              {
                title: t("home.friendly"),
                body: t("home.friendlyBody"),
              },
              {
                title: t("home.convention"),
                body: t("home.conventionBody"),
              },
              {
                title: t("home.public"),
                body: t("home.publicBody"),
              },
            ]}
          />
        </section>

        <section className="border-border flex flex-wrap items-end justify-between gap-6 border-t pt-8">
          <div className="flex flex-col gap-3">
            <h2 className="studio-title">{t("home.ready")}</h2>
            <p className="text-secondary max-w-2xl text-base">
              {t("home.readyBody")}
            </p>
          </div>
          <Button
            href="/explore"
            label={t("home.go")}
            size="lg"
            variant="primary"
          />
        </section>
      </div>
    </div>
  );
}

interface Cell {
  title: string;
  body: string;
}

function Cells({ cells }: { cells: Array<Cell> }) {
  return (
    <div className="studio-grid">
      {cells.map(({ title, body }) => (
        <div className="studio-cell" key={title}>
          <h3 className="studio-heading text-xl">{title}</h3>
          <p className="text-secondary text-sm">{body}</p>
        </div>
      ))}
    </div>
  );
}
