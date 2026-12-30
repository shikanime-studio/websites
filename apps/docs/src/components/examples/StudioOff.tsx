import { Button } from "@astryxdesign/core/Button";
import { StudioOff } from "@shikanime-studio/design";

export default function Example() {
  return (
    <div className="flex flex-col gap-6">
      <StudioOff
        reason={{
          label: "Not in this browser",
          what: "Folders can't be opened.",
          help: "Only Chrome and Edge on a computer can. Here, choose photos one by one.",
        }}
      >
        {(off) => <Button {...off} label="Choose a folder" />}
      </StudioOff>
      <StudioOff
        reason={{
          label: "Not in this browser",
          what: "Edits can't be shown.",
          help: "This browser has no WebGPU. On Android and on a computer, use Chrome.",
        }}
      >
        <div className="flex gap-2">
          <Button label="Crop" />
          <Button label="Curves" />
        </div>
      </StudioOff>
    </div>
  );
}
