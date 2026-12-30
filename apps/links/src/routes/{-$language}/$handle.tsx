import { createFileRoute, notFound } from "@tanstack/react-router";
import { ProfileCard } from "../../components/profile/ProfileCard";
import { messages } from "../../i18n/messages";
import { pageAt } from "../../lib/addresses";

export const Route = createFileRoute("/{-$language}/$handle")({
  loader: ({ location }) => {
    const page = pageAt(location.pathname);
    if (!page) throw notFound();
    return page;
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { profile, language } = loaderData;
    return {
      meta: [
        { title: profile.name },
        {
          name: "description",
          content: profile.job
            ? messages[language][profile.job]
            : profile.motto.join(""),
        },
      ],
    };
  },
  component: ProfileRoute,
});

function ProfileRoute() {
  const { handle, profile } = Route.useLoaderData();
  return <ProfileCard handle={handle} profile={profile} />;
}
