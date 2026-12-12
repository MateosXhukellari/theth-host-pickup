# Roadmap

- [x] #5 Tourist language choice (DE, IT, FR, PL, CS, HE)
- [x] #8 AI output checks
- [x] #8 Demo limitations note on About
- [x] Re-verify the full tourist→host flow
- [ ] #8 Reset demo passcode: built and locked; waits on the user adding the DEMO_RESET_PASSCODE secret (then check a real reset with the right passcode)
- [ ] #8 AI rate limit: parked by the user ("we'll decide later"); would also cover the voice-note transcription call. Tradeoff (no standard primitive; per-IP limit can lock out a shared venue Wi-Fi)
- [x] #7 Side-by-side demo mode (header toggle, ?view=demo, pulse, remembered host filter)
- [x] #6 Real host voice note (record, transcribe, fallback to demo sample)
- [x] Re-verify the full flow in demo mode and single views
- [x] #10 Host withdraw after confirming, three-step backup ladder, statuses, timeline, tests
- [x] #10 README table and change list updated
- [ ] #10 Open decision for the user: keep step 1 = own host's arrangement, or make the neighbour its own step as in the TeDera order

## Live-Albania pivot (12 Dec, demo-ready 16:00, ends 19:00)
- [x] P1 3D map home (MapLibre) + town pages
- [x] P1 live furgon board
- [x] P1 reporter view: voice/text → AI extraction → confirm/edit → publish
- [x] P1 seat reservation, driver accept/decline/cancel, next-departure suggestion
- [x] P1 tourist languages, demo mode, labelled demo data
- [x] P2 roads, fair prices
- [x] P3 ask locals, local picks
- [x] Tests, browser run of the demo story
- [ ] New logo (pin mark in header + favicon, full logo on About and home): waits on the user uploading the file
- [ ] DEMO_RESET_PASSCODE secret: waits on the user; needed to refresh departure times before the pitch
- [ ] Not done: person on two real phones; native read of Albanian UI text
- [ ] Logo: full logo on About + home hero, pin mark in header + favicon, gold accent
- [ ] Quick wins: Village now, Hazards, Cash info, quiet neighbouring villages (Razëm, Bogë, Nikç), hidden places, local makers
- [ ] Only if time allows (else README roadmap): guest profile, shared cars, ride-sharing alternatives, offline SOS, time-saved counter
- [ ] README: team's problem list A–E, covered vs roadmap
