import { Skeleton } from "@astryxdesign/core/Skeleton";
import {
  StudioBlockLoading,
  StudioLoading,
  StudioWaiting,
} from "@shikanime-studio/design";

export default function Example() {
  return (
    <div className="flex flex-col gap-6">
      <StudioLoading label="Opening the photo" />
      <StudioBlockLoading height={64} label="Loading the sortie" />
      <StudioWaiting label="Loading your files">
        <Skeleton height={16} width="40%" />
        <Skeleton height={64} />
      </StudioWaiting>
    </div>
  );
}
