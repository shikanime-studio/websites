import offline from "../../playwright.offline.config";
import { change } from "./database";

export const server = {
  baseURL: offline.use?.baseURL ?? "",
  secret: "only-for-the-browser-tests-0123456789",
  run: change,
};
