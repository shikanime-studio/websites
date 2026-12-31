// @vitest-environment node
import { migrated } from "@shikanime-studio/config/migrations";
import * as fc from "fast-check";
import { expect, it } from "vitest";

/** What was sent before there were tickets, which 0001 makes one of each. */
const sent = fc.record({
  id: fc.uuid(),
  sent_from: fc.constantFrom("fade", "support"),
  message: fc.string({ minLength: 1 }).filter((text) => !text.includes("\0")),
  reply_email: fc.option(fc.emailAddress()),
  sent_at: fc.nat(2 ** 30),
  done_at: fc.option(fc.nat(2 ** 30)),
});

it("keeps all that was sent before there were tickets", async () => {
  await fc.assert(
    fc.property(
      fc.uniqueArray(sent, { selector: ({ id }) => id, maxLength: 8 }),
      (all) => {
        const { sqlite, migrate } = migrated("0001");
        const insert = sqlite.prepare(
          "insert into feedback values (?, ?, ?, ?, ?, ?)",
        );
        for (const one of all) {
          const { id, sent_from, message, reply_email, sent_at, done_at } = one;
          insert.run(id, sent_from, message, reply_email, sent_at, done_at);
        }
        migrate();
        const found = sqlite
          .prepare(
            `select t.id, sent_from, message, reply_email, sent_at,
               iif(state = 'closed', changed_at, null) as done_at
             from ticket t join ticket_message m on m.ticket_id = t.id
             order by t.id`,
          )
          .all()
          .map((row) => ({ ...row }));
        expect(found).toEqual([...all].sort((a, b) => (a.id < b.id ? -1 : 1)));
      },
    ),
    { numRuns: 40 },
  );
});
