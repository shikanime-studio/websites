import type { PublicPageType } from "@shikanime-studio/links-sdk/contract";
import type { Profile } from "../lib/profiles";
import { HandleSchema } from "@shikanime-studio/accounts-sdk/handle";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { publicPage } from "@shikanime-studio/foundation/public-page";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { Effect, Schema } from "effect";
import { NarrowPage } from "../components/pages/NarrowPage";
import { PersonCard } from "../components/profile/PersonCard";
import { ProfileCard } from "../components/profile/ProfileCard";
import { wordIn } from "../i18n/messages";
import { SITE } from "../lib/config";
import { pageOf, profileOf } from "../lib/profiles";
import { getPage } from "../rpc/client";

type Shown =
  | { readonly by: "person"; readonly page: PublicPageType }
  | {
      readonly by: "studio";
      readonly handle: string;
      readonly profile: Profile;
    };

const isHandle = Schema.is(HandleSchema);

/** What is written here needs no server, so it also stands without one. */
const orNone = (asked: ReturnType<typeof getPage>) =>
  asked.catch((error: unknown) =>
    Effect.runPromise(
      Effect.as(Effect.logWarning("No page could be read", error), null),
    ),
  );

/** The page that someone made, or the one that is written here. */
const shownAt = async (handle: string): Promise<Shown | null> => {
  const profile = profileOf(handle);
  const written = profile && ({ by: "studio", handle, profile } as const);
  if (!isHandle(handle)) return written ?? null;
  const asked = getPage(handle);
  const page = await (written ? orNone(asked) : asked);
  return page ? { by: "person", page } : (written ?? null);
};

export const Route = createFileRoute("/$handle")({
  loader: async ({ params }) => {
    const shown = await shownAt(params.handle.toLowerCase());
    if (!shown) throw notFound();
    return shown;
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    // What belongs to someone stays out of search engines.
    if (loaderData.by === "person")
      return { meta: [{ title: loaderData.page.name }] };
    const { handle, profile } = loaderData;
    const language = currentLanguage();
    return publicPage({
      site: SITE,
      path: pageOf(handle),
      name: "Links",
      title: profile.name,
      description: profile.job
        ? wordIn(language, profile.job)
        : profile.motto.join(""),
      language,
    });
  },
  component: SomeonesPage,
});

function SomeonesPage() {
  const shown = Route.useLoaderData();
  return (
    <NarrowPage>
      {shown.by === "person" ? (
        <PersonCard page={shown.page} />
      ) : (
        <ProfileCard handle={shown.handle} profile={shown.profile} />
      )}
    </NarrowPage>
  );
}
