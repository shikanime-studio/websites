import {
  cubes,
  cubesTransform,
  cubesViewBox,
} from "@shikanime-studio/design/mark";

interface Milestone {
  /** As a machine reads it. */
  date: string;
  when: string;
  name: string;
  what: string;
}

/** One for each part of the studio's logo, which they put together. */
const milestones: readonly Milestone[] = [
  {
    date: "2011-11",
    when: "November 2011",
    name: "A fan site",
    what: "Music videos, a fanzine and a web radio about anime.",
  },
  {
    date: "2014",
    when: "2014",
    name: "The cube and the teams",
    what: "The logo of today, a name in Japanese, and teams in League of Legends.",
  },
  {
    date: "2022",
    when: "2022",
    name: "One small computer",
    what: "Kubernetes runs on a Raspberry Pi.",
  },
  {
    date: "2023",
    when: "2023",
    name: "Infinity Horizons",
    what: "A manifesto for people who love anime, comics and games.",
  },
  {
    date: "2024",
    when: "2024",
    name: "From one machine to a cluster",
    what: "The studio becomes a company, and gets a second machine.",
  },
  {
    date: "2025",
    when: "2025",
    name: "People first",
    what: "The studio starts from people, not products. KubeCon comes to Tokyo.",
  },
  {
    date: "2026",
    when: "2026",
    name: "The apps",
    what: "Fade, Accounts, Transfert and Sorties, on one account.",
  },
];

/** The parts of the logo from the ground up, as something is built. */
const order = [6, 4, 3, 5, 2, 1, 0];

function Logo({ built }: { built: number }) {
  const standing = new Set(order.slice(0, built));
  return (
    <svg aria-hidden="true" className="timeline__logo" viewBox={cubesViewBox}>
      <g transform={cubesTransform}>
        {cubes.map((cube, index) => (
          <path data-built={standing.has(index)} d={cube} key={cube} />
        ))}
      </g>
    </svg>
  );
}

/** The years of the studio, each of which adds a part to its logo. */
export default function HistoryTimeline() {
  return (
    <ol className="timeline">
      {milestones.map(({ date, when, name, what }, index) => (
        <li className="timeline__step" key={date}>
          <Logo built={index + 1} />
          <div>
            <time className="studio-label" dateTime={date}>
              {when}
            </time>
            <p className="timeline__name">{name}</p>
            <p>{what}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
