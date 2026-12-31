import { makeMemory } from "./memory";
import { describeLaws } from "./testings/laws";

describeLaws("files in memory", makeMemory);
