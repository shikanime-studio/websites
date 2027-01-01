import type { ButtonProps } from "@astryxdesign/core/Button";
import type { Duration } from "effect";
import type { ActionState } from "../../action/sign";
import { Button } from "@astryxdesign/core/Button";
import { Sign } from "../../action/sign";
import { useSign } from "../../action/useSign";
import { useStudioWords } from "../../i18n/words";
import { usualSignStays } from "../../usual";

export interface StudioActionButtonProps extends Omit<
  ButtonProps,
  "clickAction" | "isLoading"
> {
  /** How far the action is: `rest`, `doing`, `done` or `failed`. */
  state: ActionState;
  /** How long the sign of the end stays. */
  signStays?: Duration.Input;
}

/**
 * A button whose action takes time. In place of its words it shows a ring while
 * that goes on, and then for a moment whether it worked. Its size stays.
 */
export function StudioActionButton({
  state,
  signStays = usualSignStays,
  ...props
}: StudioActionButtonProps) {
  const words = useStudioWords();
  const sign = useSign(state, signStays);
  const how = Sign.$is("End")(sign) ? sign.how : undefined;
  return (
    <>
      <Button
        {...props}
        // Its words are hidden behind the sign, and still are its name.
        {...(how && { "aria-label": props["aria-label"] ?? props.label })}
        data-end={how}
        isLoading={Sign.$is("Ring")(sign)}
      />
      {/* Why it failed is for the app to say, where it helps. */}
      <span className="studio-action-said" role="status">
        {how === "done" ? words.done : ""}
      </span>
    </>
  );
}
