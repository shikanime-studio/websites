import type { UnsupportedProps } from "./UnsupportedHelp";
import { Banner } from "@astryxdesign/core/Banner";
import { WarningIcon } from "../icons/WarningIcon";
import { UnsupportedHelp } from "./UnsupportedHelp";

/**
 * The same sign with all its words, in place of what this browser or device
 * can't show, or on top of a page of which a part doesn't work.
 */
export function StudioUnsupportedNotice({
  id,
  what,
  help,
  link,
  onDismiss,
}: UnsupportedProps & {
  /** Lets people wave it away. Keep it away then: call this and leave it out. */
  onDismiss?: () => void;
}) {
  return (
    <Banner
      description={<UnsupportedHelp help={help} link={link} />}
      icon={<WarningIcon />}
      id={id}
      status="warning"
      title={what}
      {...(onDismiss ? { isDismissable: true, onDismiss } : {})}
    />
  );
}
