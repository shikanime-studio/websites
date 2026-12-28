import type { PublicProfile } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { Link } from "@tanstack/react-router";
import { MapPin } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { Portrait } from "./Portrait";

/** Who they are, and a way to ask them for a shoot. */
export function PhotographerHeader({
  profile,
  handle,
}: {
  profile: PublicProfile;
  handle: string;
}) {
  const t = useWords();
  return (
    <header className="flex flex-col items-center gap-4 text-center">
      <Portrait image={profile.image} name={profile.name} />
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
          search={{ kind: "shoot", for: handle }}
          to="/new"
        >
          <Button label={t("public.request")} size="md" variant="primary" />
        </Link>
      ) : (
        <p className="text-secondary text-xs">{t("public.closed")}</p>
      )}
    </header>
  );
}
