import type { ProfileForm } from "../../hooks/useMyProfile";
import { Card } from "@astryxdesign/core/Card";
import { WaitingNote } from "@shikanime-studio/app/waiting-changes";
import { outbox } from "../../lib/outbox";
import { ProfileFields } from "./ProfileFields";
import { ProfileLinks } from "./ProfileLinks";
import { SaveProfile } from "./SaveProfile";

/** One's own page, to change: who they are, their links, and saving it. */
export function ProfileEditor({ form }: { form: ProfileForm }) {
  return (
    <>
      <div className="mt-6 flex flex-col gap-5">
        <Card padding={6}>
          <ProfileFields form={form} />
        </Card>
        <Card padding={6}>
          <ProfileLinks
            links={form.profile.links}
            onChange={(links) => {
              form.change({ links });
            }}
          />
        </Card>
      </div>
      <div className="mt-5 flex flex-col">
        <WaitingNote
          isAbout={({ _tag }) => _tag === "saveMyProfile"}
          outbox={outbox}
        />
      </div>
      <SaveProfile form={form} />
    </>
  );
}
