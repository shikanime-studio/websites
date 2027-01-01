import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  camerasIn,
  chooseCamera,
  isPhoto,
  lastingName,
  savedIn,
  stateOf,
} from "./cameras";

const word = fc
  .stringMatching(/^[A-Z][\w-]{0,8}$/)
  .filter((one) => one !== "MTP");
const model = (maker: fc.Arbitrary<string>) =>
  fc.tuple(maker, word, word).map((words) => words.join(" "));
const port = fc
  .tuple(fc.nat({ max: 999 }), fc.nat({ max: 999 }))
  .map((at) => `usb:${at.map((one) => String(one).padStart(3, "0")).join()}`);
const known = model(fc.constantFrom("Sony", "Fuji"));
const other = model(word.filter((one) => !/^(?:Sony|Fuji)/.test(one)));
const cameras = (of: fc.Arbitrary<string>) =>
  fc.array(fc.record({ model: of, port }), { maxLength: 4 });

describe("what gPhoto2 says", () => {
  it("has each camera of its table, and no other line", async () => {
    await fc.assert(
      fc.property(cameras(fc.oneof(known, other)), (plugged) => {
        const table = [
          "Model                          Port            ",
          "-".repeat(58),
          ...plugged.map((one) => `${one.model.padEnd(30)} ${one.port}   `),
          "",
        ].join("\n");
        expect(camerasIn(table)).toEqual(plugged);
      }),
    );
  });

  it("names the file that it saved, unless that is in another folder", async () => {
    const name = fc.stringMatching(/^[\w ()-]{1,12}\.\w{3}$/);
    await fc.assert(
      fc.property(name, name, (folder, file) => {
        expect(savedIn(`Saving file as ${file}`)).toBe(file);
        expect(savedIn(`Saving file as ../${folder}/${file}`)).toBeUndefined();
        expect(savedIn(`Keeping file ${file} on the camera`)).toBeUndefined();
        expect(isPhoto(`tmpfile${file}`)).toBe(false);
      }),
    );
  });
});

describe("the camera to wait for", () => {
  it("is one of Sony or Fujifilm, when there is one", async () => {
    await fc.assert(
      fc.property(cameras(other), known, port, (others, name, at) => {
        const own = { model: name, port: at };
        expect(chooseCamera([...others, own])).toEqual(own);
        expect(chooseCamera(others)).toEqual(others[0]);
      }),
    );
  });

  it("is no phone, and a Sony that only shows its card says so", async () => {
    await fc.assert(
      fc.property(other, known, port, (phone, name, at) => {
        const onlyPhone = [{ model: `${phone} (MTP)`, port: at }];
        expect(stateOf(chooseCamera(onlyPhone))).toEqual({ _tag: "searching" });
        const card = { model: `${name} (MTP mode)`, port: at };
        expect(stateOf(chooseCamera([...onlyPhone, card]))).toEqual({
          ...{ _tag: "wrongMode", model: card.model },
        });
      }),
    );
  });
});

describe("what a photo is called", () => {
  const second = fc.integer({ min: 0, max: 4e9 });
  const at = (seconds: number) => new Date(seconds * 1000);

  it("differs from one time to the next, when the camera says nothing", async () => {
    await fc.assert(
      fc.property(fc.nat(9999), second, second, (count, one, other) => {
        fc.pre(one !== other);
        const name = `capt${String(count).padStart(4, "0")}.arw`;
        const lasting = lastingName(name, at(one));
        expect(lasting).toMatch(/^\d{14}-\d{4}\.arw$/);
        expect(lasting).not.toBe(lastingName(name, at(other)));
      }),
    );
  });

  it("stays as the camera has it", async () => {
    await fc.assert(
      fc.property(
        fc.stringMatching(/^(?:DSCF|DSC0)\d{4}\.(?:JPG|RAF|ARW)$/),
        second,
        (name, seconds) => {
          expect(lastingName(name, at(seconds))).toBe(name);
        },
      ),
    );
  });
});
