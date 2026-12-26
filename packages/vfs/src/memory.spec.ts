import { describeLaws } from "./laws-fixture";
import { makeMemory } from "./memory";

describeLaws("files in memory", makeMemory);
