import type { StudioUser } from "@shikanime-studio/sdk/session";
import { Avatar } from "@astryxdesign/core/Avatar";

/** As whom something is sent, in the place of the field for an address. */
export function FeedbackUser({ user }: { user: StudioUser }) {
  return (
    <div className="studio-feedback__user">
      <Avatar
        name={user.name}
        size="md"
        {...(user.image && { src: user.image })}
      />
      <span className="studio-feedback__names">
        <span className="studio-feedback__name">{user.name}</span>
        <span className="studio-feedback__email">{user.email}</span>
      </span>
    </div>
  );
}
