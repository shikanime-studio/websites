import { pathIn } from "@shikanime-studio/design/i18n/paths";
import { publicPage } from "@shikanime-studio/foundation/public-page";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { ProfileCard } from "../../components/profile/ProfileCard";
import { messages } from "../../i18n/messages";
import { links, pageAt } from "../../lib/addresses";
import { pageOf } from "../../lib/profiles";

const APP_NAME = "Links";

export const Route = createFileRoute("/{-$language}/$handle")({
  loader: ({ location }) => {
    const page = pageAt(location.pathname);
    if (!page) throw notFound();
    return page;
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { handle, profile, language } = loaderData;
    return publicPage({
      site: links.site,
      path: pathIn(language, pageOf(handle)),
      name: APP_NAME,
      title: profile.name,
      description: profile.job
        ? messages[language][profile.job]
        : profile.motto.join(""),
      language,
    });
  },
  component: ProfileRoute,
});

function ProfileRoute() {
  const { handle, profile } = Route.useLoaderData();
  return <ProfileCard handle={handle} profile={profile} />;
}
