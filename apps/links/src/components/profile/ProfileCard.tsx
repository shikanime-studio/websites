import type { Profile } from "../../lib/profiles";
import { Fragment } from "react";
import { Face } from "./Face";
import { Handle } from "./Handle";
import { LinkList } from "./LinkList";

/** Someone of the studio, and where else to find them. */
export function ProfileCard({
  handle,
  profile,
}: {
  handle: string;
  profile: Profile;
}) {
  return (
    <>
      <div className="flex items-center gap-5">
        <Face />
        <div className="@container min-w-0 flex-1">
          <Handle handle={handle} />
          <p
            className="mt-2 text-sm leading-5 md:text-base md:leading-5 text-balance text-secondary break-keep"
            lang={profile.mottoLanguage}
          >
            {profile.motto.map((part) => (
              <Fragment key={part}>
                {part}
                <wbr />
              </Fragment>
            ))}
          </p>
        </div>
      </div>
      <LinkList
        links={profile.links.map(({ service, name, href }) => ({
          icon: service,
          name,
          href,
        }))}
      />
    </>
  );
}
