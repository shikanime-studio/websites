/** What runs in the seal before a module, from `sealedModules` in Vite. */
declare module "virtual:sealed-modules" {
  const script: string;
  export default script;
}
