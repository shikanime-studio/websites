/** HTML that the build made, of text or of code. */
export function WrittenText({ html }: { html: string }) {
  return (
    <div
      className="prose__part"
      // Written by us, and made into HTML when the site is built.
      // eslint-disable-next-line react-dom/no-dangerously-set-innerhtml
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
