import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { FolderOpen } from "lucide-react";

/** In place of the photos, while the browser wants to ask before it reads. */
export function ReopenFolder({
  name,
  reopen,
}: {
  name: string;
  reopen: () => Promise<void>;
}) {
  return (
    <EmptyState
      title={`Pick up where you left off in “${name}”`}
      description="Your browser asks before Fade reads the photos again."
      icon={<FolderOpen className="h-16 w-16 opacity-30" />}
      actions={
        <Button
          label="Reopen"
          onClick={() => {
            void reopen();
          }}
          variant="primary"
        />
      }
    />
  );
}
