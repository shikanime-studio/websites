import { Button } from "@astryxdesign/core/Button";

export default function Example() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button label="Send files" variant="primary" />
      <Button label="Choose others" variant="secondary" />
      <Button label="Discard" variant="ghost" />
      <Button
        isDisabled
        label="Invite"
        tooltip="This needs a connection."
        variant="secondary"
      />
    </div>
  );
}
