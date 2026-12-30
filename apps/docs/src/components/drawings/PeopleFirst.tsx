/** From the outside in, as the wider ones lie under the others. */
const rings = [
  { name: "products", radius: 150 },
  { name: "solutions", radius: 122 },
  { name: "challenges", radius: 94 },
  { name: "people", radius: 66 },
];

/** What the studio starts from, in the middle, and what comes of it. */
export default function PeopleFirst() {
  return (
    <figure className="drawing">
      <svg
        aria-label="Five circles inside each other. Me and my aspirations are in the middle, then people, challenges, solutions, and products on the outside."
        role="img"
        viewBox="0 0 320 320"
      >
        {rings.map(({ name, radius }) => (
          <g key={name}>
            <circle className="drawing__shape" cx="160" cy="160" r={radius} />
            <text textAnchor="middle" x="160" y={160 - radius + 19}>
              {name}
            </text>
          </g>
        ))}
        <circle className="drawing__core" cx="160" cy="160" r="38" />
        <text className="drawing__on-core" textAnchor="middle" x="160" y="165">
          me
        </text>
      </svg>
      <figcaption>
        Start in the middle: from aspirations to people, and to products last.
      </figcaption>
    </figure>
  );
}
