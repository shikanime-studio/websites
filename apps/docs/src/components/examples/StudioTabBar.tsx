import { BellIcon, StudioFrame, StudioTabBar } from "@shikanime-studio/design";

export default function Example() {
  return (
    <StudioFrame
      header={null}
      tabs={
        <StudioTabBar
          home={{ href: "/", active: true }}
          label="Pages"
          tabs={[
            { href: "/following", label: "Following", icon: <BellIcon /> },
          ]}
        />
      }
    >
      <p className="studio-shell py-6">The page is here.</p>
    </StudioFrame>
  );
}
