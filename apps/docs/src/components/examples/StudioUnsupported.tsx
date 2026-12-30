import { Button } from "@astryxdesign/core/Button";
import {
  StudioUnsupported,
  StudioUnsupportedNotice,
} from "@shikanime-studio/design";
import { useId } from "react";

export default function Example() {
  const reason = useId();
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button aria-describedby={reason} isDisabled label="Choose a folder" />
        <StudioUnsupported
          help="Only Chrome and Edge on a computer can. Here, choose photos one by one."
          id={reason}
          what="Folders can't be opened."
        />
      </div>
      <StudioUnsupportedNotice
        help="This browser has no WebGPU. On Android and on a computer, use Chrome."
        link={{ href: "#", label: "See what works" }}
        what="Edits can't be shown, and zoom is off."
      />
    </div>
  );
}
