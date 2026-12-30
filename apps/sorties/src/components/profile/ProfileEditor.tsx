import type { ProfileForm } from "../../hooks/useMyProfile";
import { Card } from "@astryxdesign/core/Card";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import { WaitingNote } from "@shikanime-studio/foundation/waiting-note";
import * as stylex from "@stylexjs/stylex";
import { outbox } from "../../lib/outbox";
import { ProfileFields } from "./ProfileFields";
import { ProfileLinks } from "./ProfileLinks";
import { SaveProfile } from "./SaveProfile";

const styles = stylex.create({
  // A phone has the room for what is in it, not for what is around that.
  card: {
    padding: {
      default: spacingVars["--spacing-4"],
      "@media (min-width: 40rem)": spacingVars["--spacing-6"],
    },
  },
});

/** One's own page, to change: who they are, their links, and saving it. */
export function ProfileEditor({ form }: { form: ProfileForm }) {
  return (
    <>
      <div className="mt-6 flex flex-col gap-5">
        <Card padding={6} xstyle={styles.card}>
          <ProfileFields form={form} />
        </Card>
        <Card padding={6} xstyle={styles.card}>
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
