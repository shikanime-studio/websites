/// <reference types="vite/client" />

/** A picture in the widths and formats that its address asks for. */
declare module "*&as=picture" {
  import type { Picture } from "./components/pictures/Scene";

  const picture: Picture;
  export default picture;
}

/** The address of a picture that was made smaller. */
declare module "*&withoutEnlargement" {
  const address: string;
  export default address;
}

/** A picture that was made smaller, with its new size. */
declare module "*&as=meta:src;width;height" {
  const picture: { src: string; width: number; height: number };
  export default picture;
}
