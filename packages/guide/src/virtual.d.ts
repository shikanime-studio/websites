/** Written by `vite.ts`, from the pages that the app names there. */
declare module "virtual:guide" {
  const pages: readonly import("./page").Written[];
  export default pages;
}

/** Written by `vite.ts`, from the files beside the code of the modules. */
declare module "virtual:module-guides" {
  const guides: import("./page").ModuleGuides;
  export default guides;
}
