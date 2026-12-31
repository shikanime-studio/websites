import { StudioReading } from "@shikanime-studio/design";

export default function Example() {
  return (
    <StudioReading
      after={{ href: "/guide/share", label: "Share photos" }}
      before={{ href: "/guide", label: "Overview" }}
      current="/guide/export"
      groups={[
        { pages: [{ href: "/guide", label: "Overview" }] },
        {
          name: "Your photos",
          pages: [
            { href: "/guide/export", label: "Export photos" },
            { href: "/guide/share", label: "Share photos" },
          ],
        },
      ]}
      label="Pages of the guide"
      parts={[
        { id: "format", text: "Choose a format", depth: 2 },
        { id: "size", text: "Choose the size", depth: 2 },
      ]}
    >
      <article className="prose">
        <h1>Export photos</h1>
        <p>Exporting draws a photo with its edits as a new file.</p>
        <h2 id="format">Choose a format</h2>
        <p>JPEG opens everywhere.</p>
        <h2 id="size">Choose the size</h2>
        <p>Leave it full to print.</p>
      </article>
    </StudioReading>
  );
}
