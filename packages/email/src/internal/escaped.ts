const entities: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

const signs = /["&'<>]/g;

/** Text as it is written in HTML, between tags or in an attribute. */
export const escaped = (text: string): string =>
  text.replaceAll(signs, (sign) => entities[sign] ?? sign);
