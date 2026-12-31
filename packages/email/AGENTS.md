# Email

Writes the emails of the studio, and sends each once.

Read the `AGENTS.md` of the root, `packages/AGENTS.md` and the `README.md` here
first.

## Careful

- Send only through `Outgoing.once`, so that nobody gets an email twice.
- Tests use `Mailer.layerMemory`. Never send a real email from a test or a
  script.
- One email for each person. Nobody sees who else got it.
- Everything in a `Letter` is plain text. Do not put HTML in it.
- The plan at Cloudflare is free, with a small number of emails a day. Ask
  before you add a new kind.
