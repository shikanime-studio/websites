const lineEnd = /\r?\n/;

/** Where an app may be sent back to: a page of its own that nobody can fake. */
const isSafe = (address: string): boolean => {
  if (!URL.canParse(address)) return false;
  const { protocol, hostname, hash, username, password } = new URL(address);
  return (
    (protocol === "https:" ||
      (protocol === "http:" && hostname === "localhost")) &&
    hash === "" &&
    username === "" &&
    password === ""
  );
};

/** The addresses typed one on each line, and those that can't be used. */
export function redirectsOf(typed: string): {
  addresses: string[];
  refused: string[];
} {
  const lines = typed.split(lineEnd).map((line) => line.trim());
  const all = [...new Set(lines.filter(Boolean))];
  return {
    addresses: all.filter(isSafe),
    refused: all.filter((address) => !isSafe(address)),
  };
}
