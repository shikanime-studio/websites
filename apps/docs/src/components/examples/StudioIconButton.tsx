import { BellIcon, StudioIconButton } from "@shikanime-studio/design";

export default function Example() {
  return (
    <div className="flex flex-wrap items-center gap-3 pt-10">
      <StudioIconButton
        icon={<BellIcon />}
        label="Notifications"
        variant="secondary"
      />
      <StudioIconButton
        icon={<BellIcon />}
        isIconOnly={false}
        label="Follow"
        variant="secondary"
      />
    </div>
  );
}
