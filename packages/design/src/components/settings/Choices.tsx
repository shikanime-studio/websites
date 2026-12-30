import { useEffect, useRef } from "react";

/** One of a few answers, the chosen one with its light on. */
export function Choices<Value extends string>({
  name,
  title,
  values,
  chosen,
  labelOf,
  langOf,
  onChoose,
}: {
  /** Of the group, and of no other one on the page. */
  name: string;
  title: string;
  values: readonly Value[];
  chosen: Value;
  labelOf: (value: Value) => string;
  /** The language that an answer is written in, where it is not the page's. */
  langOf?: (value: Value) => string;
  onChoose: (value: Value) => void;
}) {
  const groupRef = useRef<HTMLFieldSetElement>(null);
  useEffect(() => {
    // What was pressed before the page's scripts ran is only marked so far.
    const pressed =
      groupRef.current?.querySelector<HTMLInputElement>(":checked");
    const early = values.find((value) => value === pressed?.value);
    if (early !== undefined && early !== chosen) onChoose(early);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, at the start
  }, []);
  return (
    <fieldset className="studio-choices" ref={groupRef}>
      <legend className="studio-label">{title}</legend>
      {values.map((value) => (
        <label className="studio-choice" key={value} lang={langOf?.(value)}>
          <input
            // Else a browser may bring back what was chosen before a reload.
            autoComplete="off"
            checked={value === chosen}
            name={name}
            onChange={() => onChoose(value)}
            type="radio"
            value={value}
          />
          {labelOf(value)}
        </label>
      ))}
    </fieldset>
  );
}
