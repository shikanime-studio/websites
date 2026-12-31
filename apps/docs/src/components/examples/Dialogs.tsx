import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent, LayoutFooter } from "@astryxdesign/core/Layout";
import { TextInput } from "@astryxdesign/core/TextInput";
import { StudioFact, StudioFacts } from "@shikanime-studio/design";
import { useState } from "react";

export default function Example() {
  const [projects, setProjects] = useState(["Autumn portraits"]);
  const [isOpen, setIsOpen] = useState(false);

  const make = (name: string) => {
    setProjects((before) => [...new Set([name, ...before])]);
    setIsOpen(false);
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Button
          label="New project"
          onClick={() => setIsOpen(true)}
          variant="primary"
        />
      </div>
      <StudioFacts>
        {projects.map((project) => (
          <StudioFact key={project} name={project}>
            <a href="/project">{`Open ${project}`}</a>
          </StudioFact>
        ))}
      </StudioFacts>
      <Dialog
        aria-label="New project"
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        purpose="form"
        width="min(24rem, 90vw)"
      >
        <NewProject onClose={() => setIsOpen(false)} onMake={make} />
      </Dialog>
    </div>
  );
}

function NewProject({
  onClose,
  onMake,
}: {
  onClose: () => void;
  onMake: (name: string) => void;
}) {
  const [name, setName] = useState("");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onMake(name.trim());
        setName("");
      }}
    >
      <Layout
        content={
          <LayoutContent>
            <TextInput
              label="Name"
              onChange={setName}
              value={name}
              width="100%"
            />
          </LayoutContent>
        }
        footer={
          <LayoutFooter>
            <Button
              isDisabled={name.trim() === ""}
              label="Make it"
              type="submit"
              variant="primary"
            />
          </LayoutFooter>
        }
        header={<DialogHeader onOpenChange={onClose} title="New project" />}
      />
    </form>
  );
}
