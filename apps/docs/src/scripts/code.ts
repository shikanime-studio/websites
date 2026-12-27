/* A key on every piece of code that copies it. */
document
  .querySelectorAll<HTMLElement>(".prose pre:not(:has(> .language-mermaid))")
  .forEach((code) => {
    const frame = document.createElement("div");
    frame.className = "code";
    const key = document.createElement("button");
    key.type = "button";
    key.className = "studio-key code__copy";
    key.textContent = "Copy";
    key.addEventListener("click", () => {
      void navigator.clipboard.writeText(code.textContent.trimEnd()).then(
        () => (key.textContent = "Copied"),
        () => (key.textContent = "Not copied"),
      );
      setTimeout(() => (key.textContent = "Copy"), 1600);
    });
    code.replaceWith(frame);
    frame.append(code, key);
  });
