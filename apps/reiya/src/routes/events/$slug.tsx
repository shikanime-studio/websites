import type { CardList, ConventionType } from "../../rpc/contract";
import { Button } from "@astryxdesign/core/Button";
import { useKeep } from "@shikanime-studio/app/use-keep";
import {
  PageShell,
  StudioPageHeader,
  StudioPath,
} from "@shikanime-studio/design";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { Image } from "@unpic/react";
import { CardModal } from "../../components/card-modal/CardModal";
import { GalleryItems } from "../../components/gallery/Gallery";
import { GalleryColumns } from "../../components/gallery/GalleryColumns";
import { EmptyState } from "../../components/pages/EmptyState";
import { useWords } from "../../i18n/messages";
import { SORTIES_SITE } from "../../lib/config";
import { daysText, isOver, readSlug } from "../../lib/conventions";
import { conventionCopy, getConvention } from "../../rpc/client";

export const Route = createFileRoute("/events/$slug")({
  validateSearch: (search: { open?: unknown }): { open?: string } =>
    typeof search.open === "string" ? { open: search.open } : {},
  loader: async ({ params }) => {
    const slug = readSlug(params.slug);
    const convention = slug === null ? null : await getConvention(slug);
    if (convention === null) throw notFound();
    return convention;
  },
  head: ({ loaderData }) => ({
    meta: loaderData ? [{ title: `${loaderData.name} — Reiya` }] : [],
  }),
  component: ConventionPage,
});

function ConventionPage() {
  const t = useWords();
  const convention = Route.useLoaderData();
  useKeep(conventionCopy(convention.slug), convention);
  return (
    <>
      <StudioPath
        current={convention.name}
        levels={[{ href: "/explore", label: t("nav.explore") }]}
      />
      <PageShell>
        <StudioPageHeader
          kicker={t("convention.kicker")}
          lede={convention.description}
          title={convention.name}
        />
        <Facts convention={convention} />
        <Plan convention={convention} />
        <Booths booths={convention.booths} />
        <section aria-labelledby="merch" className="flex flex-col gap-4">
          <h2 className="studio-heading text-xl" id="merch">
            {t("convention.merch")}
          </h2>
          {convention.merch.length > 0 ? (
            <Merch items={convention.merch} />
          ) : (
            <EmptyState
              description={t("convention.noMerchHint")}
              title={t("convention.noMerch")}
            />
          )}
        </section>
      </PageShell>
    </>
  );
}

function Merch({ items }: { items: CardList }) {
  const [opened, open] = useWindowInAddress("open");
  const card = items.find((item) => item.href === opened);
  return (
    <>
      <GalleryColumns>
        <GalleryItems
          items={items}
          onSelect={(item) => {
            open(item.href);
          }}
        />
      </GalleryColumns>
      {card ? (
        <CardModal
          card={card}
          onClose={() => {
            open(null);
          }}
        />
      ) : null}
    </>
  );
}

/** Sorties fills in the rest, for whoever goes to change and send around. */
function Plan({ convention }: { convention: ConventionType }) {
  const t = useWords();
  const today = new Date().toISOString().slice(0, 10);
  const isPast = isOver(convention.days, today);
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        href={`${SORTIES_SITE}/?convention=${convention.slug}`}
        isDisabled={isPast}
        label={t("convention.plan")}
        size="lg"
        variant="primary"
      />
      <p className="text-secondary text-sm">
        {t(isPast ? "convention.over" : "convention.planHint")}
      </p>
    </div>
  );
}

function Facts({ convention }: { convention: ConventionType }) {
  const t = useWords();
  const language = formattingTag[useLanguage()];
  const { days, place, website } = convention;
  return (
    <dl className="studio-readout w-full max-w-2xl">
      <div>
        <dt>{t("convention.when")}</dt>
        <dd>{days ? daysText(days, language) : t("convention.daysTbd")}</dd>
      </div>
      <div>
        <dt>{t("convention.where")}</dt>
        <dd>{place ?? t("artist.online")}</dd>
      </div>
      {website ? (
        <div>
          <dt>{t("convention.website")}</dt>
          <dd>
            <a
              className="underline"
              href={website}
              rel="noopener noreferrer"
              target="_blank"
            >
              {new URL(website).hostname}
            </a>
          </dd>
        </div>
      ) : null}
    </dl>
  );
}

function Booths({ booths }: Pick<ConventionType, "booths">) {
  const t = useWords();
  return (
    <section aria-labelledby="booths" className="flex max-w-2xl flex-col gap-4">
      <h2 className="studio-heading text-xl" id="booths">
        {t("convention.booths")}
      </h2>
      {booths.length > 0 ? (
        <ul className="border-border border-t">
          {booths.map((booth) => (
            <li
              className="border-border flex items-center gap-3 border-b py-3"
              key={booth.id}
            >
              <Image
                alt=""
                className="h-8 w-8 shrink-0 rounded-full"
                height={32}
                layout="fixed"
                src={booth.avatar.src}
                width={32}
              />
              <span className="min-w-0 flex-1 truncate font-semibold">
                {booth.name}
              </span>
              <span className="text-secondary font-mono text-xs">
                {t("convention.items", { count: booth.itemCount })}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-secondary text-sm">{t("convention.noBooths")}</p>
      )}
    </section>
  );
}
