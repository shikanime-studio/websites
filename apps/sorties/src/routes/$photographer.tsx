import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { useLocale } from "@astryxdesign/core/i18n";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Camera, Images, MapPin } from "../components/icons";
import { SortiePath } from "../components/SortiePath";
import { useWords } from "../i18n/messages";
import { formatShootDate } from "../lib/format";
import { isSortieStatus, statusKey } from "../lib/sortie/sortie";
import { getPublicProfile } from "../rpc/client";

export const Route = createFileRoute("/$photographer")({
  loader: async ({ params }: { params: { photographer: string } }) => {
    const profile = await getPublicProfile(params.photographer);
    if (!profile) {
      throw notFound();
    }
    return profile;
  },
  component: PhotographerProfilePage,
});

interface PublicProfileView {
  name: string;
  image: string | null;
  headline: string;
  bio: string;
  location: string;
  instagram: string;
  links: Array<{ label: string; url: string }>;
  acceptRequests: boolean;
  plans: Array<{
    id: number;
    title: string;
    characterName: string;
    shootingDate: string | null;
    timezone: string;
    locationName: string;
    status: string;
  }>;
  past: Array<{
    id: number;
    title: string;
    characterName: string;
    shootingDate: string | null;
    locationName: string;
    photoCount: number;
  }>;
}

const WWW_PREFIX = /^www\./;

function PhotographerProfilePage() {
  const t = useWords();
  const profile = Route.useLoaderData() as PublicProfileView;
  const { photographer } = Route.useParams();
  return (
    <>
      <SortiePath current={profile.name} />
      <div className="studio-shell max-w-2xl py-10 md:py-14">
        <header className="flex flex-col items-center gap-4 text-center">
          {profile.image ? (
            <img
              alt={profile.name}
              className="border-border size-20 border object-cover"
              src={profile.image}
            />
          ) : (
            <span className="bg-muted border-border flex size-20 items-center justify-center border text-2xl font-semibold">
              {profile.name.slice(0, 1).toUpperCase()}
            </span>
          )}
          <div>
            <h1 className="studio-title">{profile.name}</h1>
            {profile.headline ? (
              <p className="text-secondary mt-1 text-[13.5px]">
                {profile.headline}
              </p>
            ) : null}
            {profile.location ? (
              <p className="text-secondary mt-1.5 flex items-center justify-center gap-1.5 text-xs">
                <MapPin size={13} /> {profile.location}
              </p>
            ) : null}
          </div>
          {profile.bio ? (
            <p className="text-secondary max-w-md text-sm leading-relaxed">
              {profile.bio}
            </p>
          ) : null}
          {profile.acceptRequests ? (
            <Link
              className="mt-1"
              search={{ kind: "shoot", for: photographer }}
              to="/new"
            >
              <Button label={t("public.request")} size="md" variant="primary" />
            </Link>
          ) : (
            <p className="text-secondary text-xs">{t("public.closed")}</p>
          )}
        </header>

        {profile.links.length > 0 ? (
          <section className="mt-8 flex flex-col gap-2.5">
            {profile.links.map((link: { label: string; url: string }) => (
              <a
                className="border-border bg-body hover:bg-[var(--color-background-muted)] focus-visible:ring-primary flex items-center justify-between gap-3 border px-5 py-3.5 transition-colors focus-visible:ring-2 focus-visible:outline-none"
                href={link.url}
                key={link.url}
                rel="noopener noreferrer"
                target="_blank"
              >
                <span className="text-primary text-[13.5px] font-semibold">
                  {link.label}
                </span>
                <span className="text-secondary text-xs">
                  {new URL(link.url).hostname.replace(WWW_PREFIX, "")}
                </span>
              </a>
            ))}
          </section>
        ) : null}

        {profile.plans.length > 0 ? (
          <ProfileSection eyebrow="Upcoming shoots">
            {profile.plans.map((plan) => (
              <PlanRow key={plan.id} plan={plan} />
            ))}
          </ProfileSection>
        ) : null}

        {profile.past.length > 0 ? (
          <ProfileSection eyebrow="Recent work">
            {profile.past.map((item) => (
              <PastRow item={item} key={item.id} />
            ))}
          </ProfileSection>
        ) : null}
      </div>
    </>
  );
}

function ProfileSection({
  children,
  eyebrow,
}: {
  children: React.ReactNode;
  eyebrow: string;
}) {
  return (
    <section className="mt-10">
      <p className="studio-label mb-3">{eyebrow}</p>
      <Card padding={0}>
        <div className="overflow-hidden divide-y divide-[var(--color-border)]">
          {children}
        </div>
      </Card>
    </section>
  );
}

function PlanRow({
  plan,
}: {
  plan: {
    id: number;
    title: string;
    characterName: string;
    shootingDate: string | null;
    timezone: string;
    locationName: string;
    status: string;
  };
}) {
  const t = useWords();
  const lang = useLocale();
  return (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <span
        className="text-accent flex size-9 shrink-0 items-center justify-center"
        style={{ background: "var(--color-background-muted)" }}
      >
        <Camera size={16} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-primary truncate text-sm font-semibold">
          {plan.title}
        </p>
        <p className="text-secondary truncate text-[11.5px]">
          {[
            plan.characterName,
            plan.shootingDate
              ? formatShootDate(plan.shootingDate, lang)
              : t("home.dateTbd"),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <StatusTag status={plan.status} />
    </div>
  );
}

function PastRow({
  item,
}: {
  item: {
    id: number;
    title: string;
    characterName: string;
    shootingDate: string | null;
    locationName: string;
    photoCount: number;
  };
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <span
        className="text-secondary flex size-9 shrink-0 items-center justify-center"
        style={{ background: "var(--color-background-muted)" }}
      >
        <Images size={16} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-primary truncate text-sm font-semibold">
          {item.title}
        </p>
        <p className="text-secondary truncate text-[11.5px]">
          {[item.locationName, `${item.photoCount} photos`]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      {item.shootingDate ? (
        <span className="text-secondary hidden shrink-0 text-xs sm:block">
          {item.shootingDate.slice(0, 10)}
        </span>
      ) : null}
    </div>
  );
}

function StatusTag({ status }: { status: string }) {
  const t = useWords();
  return (
    <span className="studio-label shrink-0 border border-[var(--color-border)] px-2.5 py-1 text-xs">
      {isSortieStatus(status) ? t(statusKey("shoot", status)) : status}
    </span>
  );
}
