import type { AnySQLiteColumn, SQLiteTable } from "drizzle-orm/sqlite-core";
import { is } from "drizzle-orm";
import {
  getTableConfig,
  SQLiteBoolean,
  SQLiteInteger,
  SQLiteText,
  SQLiteTimestamp,
  SQLiteTable as Table,
} from "drizzle-orm/sqlite-core";

/** Better Auth chose the names and columns of these. */
const fromBetterAuth =
  /^(?:user|session|account|verification|rate_limits|jwks|oauth_.+|project|project_member|project_invitation)$/;

/** Words that are the same for one and for many. */
const alsoSingular = /(?:^|_)(?:news|series|settings)$/;

const snake = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/;
const json = /^[[{]/;
const time = /_(?:at|since)$/;
const someone = /(?:^user_id|_by)$/;
const question = /^(?:is|has|can|should)_/;

type Config = ReturnType<typeof getTableConfig>;

const pointsAway = ({ name }: AnySQLiteColumn, { foreignKeys }: Config) =>
  foreignKeys.some((key) =>
    key.reference().columns.some((column) => column.name === name),
  );

/** What a column says wrong, each with how the studio says it. */
const columnRules: readonly [
  fault: string,
  found: (column: AnySQLiteColumn, table: Config) => boolean,
][] = [
  ["is not in snake_case", ({ name }) => !snake.test(name)],
  [
    "says yes or no: say when, or name the states",
    (column) => is(column, SQLiteBoolean),
  ],
  [
    "asks yes or no: say when, or name the states",
    ({ name }) => question.test(name),
  ],
  [
    "is a time: end it in _at or _since",
    (column) => is(column, SQLiteTimestamp) && !time.test(column.name),
  ],
  [
    "is a time: keep it as a timestamp, in seconds",
    (column) =>
      time.test(column.name) &&
      !(is(column, SQLiteTimestamp) && column.mode === "timestamp"),
  ],
  ["is empty when missing: make it null", ({ default: value }) => value === ""],
  [
    "holds JSON as plain text: use the json mode",
    (column) =>
      is(column, SQLiteText) &&
      typeof column.default === "string" &&
      json.test(column.default),
  ],
  [
    "numbers its rows: use an id of text",
    (column, table) =>
      column.primary && is(column, SQLiteInteger) && !pointsAway(column, table),
  ],
  [
    "is a time on the clock of a place: put its timezone beside it",
    ({ name }, { columns }) =>
      name.endsWith("_local") &&
      columns.every((column) => column.name !== "timezone"),
  ],
  [
    "is a person: point it at the table of users",
    (column, table) => someone.test(column.name) && !pointsAway(column, table),
  ],
];

const faultsOfTable = (table: SQLiteTable): string[] => {
  const config = getTableConfig(table);
  const { columns, foreignKeys, indexes, name } = config;
  if (fromBetterAuth.test(name)) return [];
  return [
    ...(snake.test(name) ? [] : [`${name} is not in snake_case`]),
    ...(name.endsWith("s") && !alsoSingular.test(name)
      ? [`${name} is plural: name the table after one row`]
      : []),
    ...columns.flatMap((column) =>
      columnRules
        .filter(([, found]) => found(column, config))
        .map(([fault]) => `${name}.${column.name} ${fault}`),
    ),
    ...foreignKeys
      .filter(({ onDelete }) => onDelete === undefined)
      .flatMap((key) => key.reference().columns)
      .map(
        (column) =>
          `${name}.${column.name} does not say what happens when its row goes`,
      ),
    ...indexes
      .map(({ config: { name: index } }) => index)
      .filter(
        (index) => !index.startsWith(`${name}_`) || index.endsWith("_idx"),
      )
      .map((index) => `${index} is not named after ${name} and what it finds`),
  ];
};

/**
 * What sets the tables of an app apart from those of the others. AGENTS.md says
 * the rules, under "Databases".
 */
export const faultsOfSchema = (schema: Record<string, unknown>): string[] =>
  Object.values(schema)
    .filter((value): value is SQLiteTable => is(value, Table))
    .flatMap(faultsOfTable);
