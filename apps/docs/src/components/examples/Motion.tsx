import { Button } from "@astryxdesign/core/Button";
import { useState } from "react";

export default function Example() {
  const [round, setRound] = useState(0);
  return (
    <div className="flex items-center gap-6">
      <Button
        label="Let it come in"
        onClick={() => setRound(round + 1)}
        variant="secondary"
      />
      <span className="animate-fade-in studio-heading" key={round}>
        Arrived
      </span>
    </div>
  );
}
