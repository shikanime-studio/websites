const port = 3103;
const routes = ["/", "/new"];

async function ready(): Promise<void> {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`http://localhost:${String(port)}/`);
      if (response.ok) {
        return;
      }
    } catch {
      /* server still booting */
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error("dev server never became ready");
}

await ready();
for (const route of routes) {
  await fetch(`http://localhost:${String(port)}${route}`);
}
console.warn(`warmed ${routes.join(", ")}`);
