import { Cube } from "../shapes/Cube";

const devices = [
  { name: "computer", x: 90 },
  { name: "phone", x: 230 },
];

/** Where the copies of a file were in 2024. */
export default function BackupLayers() {
  return (
    <figure className="drawing">
      <svg
        aria-label="A computer and a phone keep the same files as a Raspberry Pi, over a private network. The Raspberry Pi sends a copy to cloud storage every day."
        role="img"
        viewBox="0 0 320 330"
      >
        <rect className="drawing__area" height="222" width="318" x="1" y="1" />
        <text className="drawing__note" x="12" y="212">
          private network
        </text>
        {devices.map((device) => (
          <Device key={device.name} {...device} />
        ))}
        <path className="drawing__line" d="M160 170 L160 276" />
        <Cube size={30} x={160} y={150} />
        <text x="196" y="148">
          Raspberry Pi
        </text>
        <text className="drawing__note" x="196" y="166">
          always on
        </text>
        <text className="drawing__note" x="170" y="248">
          every day
        </text>
        <CloudStorage />
      </svg>
      <figcaption>
        Files on the devices, a copy at home, and a copy somewhere else.
      </figcaption>
    </figure>
  );
}

/** One that keeps the same files as the Raspberry Pi. */
function Device({ name, x }: { name: string; x: number }) {
  return (
    <g>
      <path className="drawing__line" d={`M${x} 58 L160 140`} />
      <rect
        className="drawing__shape"
        height="36"
        width="88"
        x={x - 44}
        y="22"
      />
      <text textAnchor="middle" x={x} y="45">
        {name}
      </text>
    </g>
  );
}

function CloudStorage() {
  return (
    <>
      <rect className="drawing__shape" height="40" width="140" x="90" y="276" />
      <text textAnchor="middle" x="160" y="301">
        cloud storage
      </text>
    </>
  );
}
