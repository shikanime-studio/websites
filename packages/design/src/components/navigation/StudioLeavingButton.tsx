import type { ButtonProps } from "@astryxdesign/core/Button";
import { Button } from "@astryxdesign/core/Button";
import { useLeaving } from "../../leaving/useLeaving";
import { LeavingIcon } from "../icons/LeavingIcon";

/**
 * A button that leaves the app, for another one of the studio or for any other
 * site. An arrow after its words marks it, and its bubble says where it leads.
 */
export function StudioLeavingButton({
  to,
  ...props
}: Omit<ButtonProps, "endContent" | "isIconOnly"> & {
  /**
   * Where it ends up, for one that does something first and has no `href` yet.
   */
  to?: string;
}) {
  const said = useLeaving(props.href ?? to ?? "", props.target);
  return said === null ? (
    <Button {...props} />
  ) : (
    <Button
      {...props}
      data-leaving=""
      endContent={<LeavingIcon />}
      // Why it is greyed matters more than where it would lead.
      tooltip={props.tooltip ?? said}
    />
  );
}
