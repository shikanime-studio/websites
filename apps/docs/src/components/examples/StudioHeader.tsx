import {
  BellIcon,
  PageId,
  StudioHeader,
  StudioMark,
  StudioUserMenu,
} from "@shikanime-studio/design";

export default function Example() {
  return (
    <>
      <StudioHeader
        brand={{ name: "Reiya", href: "/", active: false }}
        links={[
          {
            href: "/explore",
            label: "Explore",
            icon: <StudioMark size={16} />,
            active: true,
          },
          { href: "/following", label: "Following", icon: <BellIcon /> },
        ]}
        search={{ keys: "Ctrl+K", onOpen: () => {} }}
        settings="/settings"
        user={
          <StudioUserMenu onSignOut={() => {}} signIn="/login" user={null} />
        }
      />
      {/* Where the first key of the header leads. */}
      <main id={PageId} />
    </>
  );
}
