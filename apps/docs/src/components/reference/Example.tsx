import type { Frame } from "../../lib/reference/blocks";
import { useExampleFrame } from "../../hooks/useExampleFrame";
import { WrittenText } from "./WrittenText";

/** An example at work, in a page of its own, and below it its code. */
export function Example({
  name,
  frame,
  code,
}: {
  name: string;
  frame: Frame;
  /** Its code in colors, as HTML. */
  code: string;
}) {
  const address = `/examples/${name}/`;
  const frameRef = useExampleFrame(frame);
  return (
    <>
      <figure className="example" data-frame={frame}>
        <div className="example__stage">
          <iframe
            data-example
            loading="lazy"
            ref={frameRef}
            src={address}
            title={`Example: ${name}`}
          />
        </div>
        <figcaption className="example__foot">
          <span className="studio-label">Example</span>
          <a href={address}>Open on its own page</a>
        </figcaption>
      </figure>
      <WrittenText html={code} />
    </>
  );
}
