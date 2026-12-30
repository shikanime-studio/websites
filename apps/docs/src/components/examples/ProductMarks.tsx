import { marks, markSize } from "@shikanime-studio/design/marks";

export default function Example() {
  return (
    <ul className="grid grid-cols-3 gap-6 sm:grid-cols-7">
      {Object.entries(marks).map(([product, path]) => (
        <li className="flex flex-col items-center gap-2" key={product}>
          <svg
            aria-hidden="true"
            className="studio-mark"
            height={48}
            viewBox={`0 0 ${markSize} ${markSize}`}
            width={48}
          >
            <path d={path} fillRule="evenodd" />
          </svg>
          <span className="text-sm">{product}</span>
        </li>
      ))}
    </ul>
  );
}
