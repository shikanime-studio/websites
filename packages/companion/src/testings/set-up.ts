import process from "node:process";
import { findProgram } from "./program";

/** Builds the program once, before the tests and the time that they have. */
export default function setUp(): void {
  Object.assign(process.env, { STUDIO_COMPANION_PROGRAM: findProgram() });
}
