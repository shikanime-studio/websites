import type { ButtonProps } from "@astryxdesign/core/Button";
import { Button } from "@astryxdesign/core/Button";

/**
 * A key with an icon. While it has no room for its words, they show in a
 * bubble, under a mouse and with the keyboard. The bubble says the label,
 * unless `tooltip` has something better.
 */
export function StudioIconButton({
  isIconOnly = true,
  tooltip,
  ...props
}: ButtonProps & Required<Pick<ButtonProps, "icon">>) {
  const bubble = tooltip ?? (isIconOnly ? props.label : undefined);
  return (
    <Button
      {...props}
      isIconOnly={isIconOnly}
      {...(bubble === undefined ? {} : { tooltip: bubble })}
    />
  );
}
