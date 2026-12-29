/** Saves a file that this page has, as a download would. */
export function saveFile(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  // The browser reads it after the click, and does not say when it is done.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
