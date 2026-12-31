import { palette } from "@shikanime-studio/design/palette";

export default function Example() {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {Object.entries(palette).map(([name, [light, dark]]) => (
        <li className="flex items-center gap-3" key={name}>
          <span
            className="border-border size-12 shrink-0 border"
            style={{ backgroundColor: `light-dark(${light}, ${dark})` }}
          />
          <span className="flex flex-col text-sm">
            <strong>{name}</strong>
            <span className="text-secondary font-mono text-xs">
              {light} / {dark}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
