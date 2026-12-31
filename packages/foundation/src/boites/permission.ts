import { permissionFor } from "../access/permission";
import { boitesAccess } from "./access";

/** Letting an app use someone's files in Boites. */
export const boitesPermission = permissionFor({
  page: "/boites",
  other: "Boites",
  access: "files",
  check: boitesAccess,
});
