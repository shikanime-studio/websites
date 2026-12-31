import { Cube } from "../shapes/Cube";

const rows = [
  { machines: 2, says: "1 of 2 left", then: "no majority: it stops" },
  { machines: 3, says: "2 of 3 left", then: "a majority: it goes on" },
];

/** Why two machines are not safer than one. */
export default function ClusterMajority() {
  return (
    <figure className="drawing">
      <svg
        aria-label="When one of two machines is off, the one left is no majority and the cluster stops. When one of three is off, the two left are a majority and it goes on."
        role="img"
        viewBox="0 0 320 170"
      >
        {rows.map(({ machines, says, then }, row) => (
          <g key={machines} transform={`translate(0 ${String(row * 86)})`}>
            {Array.from({ length: machines }, (_, index) => (
              <Cube
                // eslint-disable-next-line react/index-key -- They never move.
                key={index}
                size={20}
                state={index === machines - 1 ? "off" : "on"}
                x={24 + index * 42}
                y={40}
              />
            ))}
            <text x="146" y="36">
              {says}
            </text>
            <text className="drawing__note" x="146" y="54">
              {then}
            </text>
          </g>
        ))}
      </svg>
      <figcaption>
        One machine is off, in a cluster of two and of three.
      </figcaption>
    </figure>
  );
}
