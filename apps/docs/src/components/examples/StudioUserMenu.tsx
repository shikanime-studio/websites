import { StudioUserMenu } from "@shikanime-studio/design";

export default function Example() {
  return (
    <div className="flex justify-end">
      <StudioUserMenu
        items={[{ label: "Your page", onClick: () => {} }]}
        onAccount={() => {}}
        onSignOut={() => {}}
        signIn="/login"
        user={{ name: "Reimu Hakurei", email: "reimu@example.com" }}
      />
    </div>
  );
}
