# src/lib: live Albania ("Sot") rules

- One query (`sotQuery`, key `["sot"]`) loads departures, reservations, reports and questions;
  `useSotRealtime` is mounted once in the index route and refetches it. Why: small data, and both
  demo frames must agree.
- Seat changes are planned by `planReserve`/`planRelease` in `sot.ts` and written by `writeSeats`
  in `sot.server.ts`, whose UPDATE checks the planned `seats_left`: the last-seat race stays
  unit-testable (`commitSeats`) and the loser replans.
- AI extraction output goes through `draftSchema` (bad field becomes null) and `groundDraft`
  (times, seats and amounts must be quoted from the message) before it reaches the form; the
  server re-runs `missingFields` on publish. Why: missing or vague values are asked, never guessed.
- Reports are stored in Albanian (`texts.sq`); tourist languages are filled in lazily by
  `fillTranslations` when a tourist in that language first sees them. Why: publishing is instant.
- Ask locals answers must pass `checkAnswer` (cites a report we sent) or become an open question.
- Demo reports are seeded by the SQL function `seed_sot_demo()` (times relative to now), called
  by the passcode-protected reset. Why: a demo board must not go stale.
