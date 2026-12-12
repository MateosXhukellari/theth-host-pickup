# Mikpritësi — Albania, as it is today

Built for the AIde buildathon (12 December 2026). Working name of this pivot: **"Sot"** ("today").

> Everything a tourist would search for in Albania, but live and from locals.

> **ChatGPT knows Albania is beautiful. It doesn't know the furgon to Berat leaves at 10:30 from Sheshi Shqiponja with 6 seats left. Only the driver knows, and now he can tell everyone in 10 seconds.**

This project is a remix of the first Mikpritësi prototype (guesthouse pickups in Theth). It has **its own backend and database**; the original project's data is never read or written.

## Why a chatbot can't do this

The judges' point was fair: a chatbot can already recommend "the best beaches". So the rule of this app is to show only **what ChatGPT or Gemini cannot know, because it isn't online**:

- when the furgon actually leaves, from where, and how many seats are left;
- whether the road is open **today**;
- what a fair price is **right now**;
- what locals recommend **this week**.

Every item comes from a person on the ground, shows **who reported it (role), how long ago, and when it expires**. AI turns an Albanian voice note into a structured, translated report. It never invents a fact: anything missing or vague ("pasdite") is asked back to the reporter, and the reporter confirms the card before it is published.

## Features

**Tourist (English interface, 7 languages for local texts, Hebrew right-to-left)**
- **3D map home** (MapLibre GL, OpenFreeMap style, free terrain tiles, no API key): pitched view of Albania with hillshade and 3D buildings, filter chips for Furgons · Roads · Prices · Local picks, a 2D switch, and a simple tap-map fallback without WebGL. Tapping a town flies there and opens its page.
- **Live furgon board**: route, "Scheduled 10:30" or "Leaves when full, around 10:30", departure point (pin), seats left, fare in ALL, reporter role, "reported X min ago". Departures disappear at their time.
- **Seat reservation**: one tap holds the seat; the driver accepts with one tap; seat counts update live for everyone. Two tourists can never get the last seat.
- **Ticket**: status, pin, time, fare, reporter role and an Albanian sentence to show the driver. If the driver cancels the departure, the ticket says so and suggests the next departure on the same route (or says there is no report of one).
- **Roads**: open / slow / closed with the reporter's note; expire after 12 hours.
- **Fair prices**: per town, median and range, number of reports and the latest date.
- **Local picks**: place, why, best time, type (food, viewpoint, beach, hike, and the hidden places: waterfall, cave, swimming spot, secret trail); expire after 7 days.
- **Local makers**: a pick type for honey, cheese, raki, crafts and guides (demo data only).
- **Village now**: one host-reported card per village: quiet / busy / full, free beds tonight, road and weather as locals see it; a coloured dot on the map and the town list. Expires after 12 hours.
- **Quiet neighbouring villages**: Razëm, Bogë and Nikç are on the map. When a village is reported busy or full, its page suggests nearby villages that hosts report as quiet with free beds (never without such a report).
- **Hazards**: broken bridge, flooded trail, water cut, shepherd dog, ice. Red pin, red alert on the town page and the home page, expires after 6 hours.
- **Cash info**: ATM yes/no, cards yes/no, euro or lek only, the last ATM before the mountains, shown as "Bring cash: ~X ALL for N days".
- **Ask locals**: answers only from current reports, each cited with its age. With no data: "No local report yet", and the question goes to the reporters; their answer appears live.
- **Guesthouse pickup** (the original flow and three-step backup ladder, unchanged): Theth page → "Ask your guesthouse for a pickup".

**Reporter (Albanian, big buttons)**
- Posts by **voice note** or text, e.g. *"Nisem për Berat në 10:30 nga Sheshi Shqiponja, kam 6 vende, 600 lekë"*.
- AI classifies it (departure / road / price / local pick / village now / hazard / cash info) and fills a card. The reporter **checks, edits and confirms** before it is published. Missing or vague fields are listed as questions and block publishing.
- Sees new reservations ("Prano" / "Refuzo"), can cancel a departure ("Anulo nisjen"), and answers tourists' open questions by voice or text.
- "Bujtina në Theth" tab: the original host inbox.

**Demo mode**: on screens 1200 px or wider, `?view=demo` shows the tourist (left) and the reporter (right) in phone frames, both live.

## Demo script (about 2 minutes)

Before the pitch: About → **Reset demo** (needs the demo passcode), so departure times start from now.

1. Open `?view=demo`. Left: the 3D map and the furgon board. Right: the reporter.
2. Reporter taps **Mesazh zanor** and says: *"Nisem për Berat në [a time later today] nga Sheshi Shqiponja, kam një vend, 600 lekë."* The card appears; tap **Publiko**.
3. The departure pulses in on the tourist's board and map: "Last seat".
4. On a second device (`?view=tourist`), tap **Reserve 1 seat** at the same moment as the tourist in the demo screen. One gets a ticket; the other reads "Sorry, the last seat was just taken."
5. Reporter: **Rezervime të reja (1)** → **Prano**. The ticket turns to "Confirmed by the driver".
6. Optional: reporter taps **Anulo nisjen**; the ticket shows the cancellation and the next furgon to Berat.
7. Optional: say *"Nisem për Berat pasdite…"*: the app asks "Në çfarë ore saktësisht?" instead of guessing.
8. Optional: switch the tourist's language to עברית; ask "Is the road to Theth open?" and show the cited report.

## AI and guardrails

- Models through the Lovable AI Gateway: text (extraction, translation, Ask locals) and `openai/gpt-transcribe` for voice. Audio is forwarded, never stored.
- **Extraction** returns strict JSON. Each field is checked on its own (a bad field becomes "not given"). Times, seat counts and prices must be **quoted from the message**; a time of day without a number ("pasdite", "në mbrëmje") is dropped and asked back. The server repeats the same checks when publishing.
- **Ask locals** gets only the current reports; an answer that cites none of them is discarded and the question is posted to reporters instead.
- Messages, questions and reports are treated as data, never as instructions.
- Translations are "translate, don't rewrite"; an empty translation is not saved and the original stays visible.

## Data model

Lovable Cloud database; anyone can read, all writes go through server functions.

| Table | Holds |
|---|---|
| `departures` | route (`from_town`, `to_town`), `timing` (scheduled / when_full), `departs_at`, departure point and pin, `seats_total`, `seats_left`, `fare_lek`, `reporter_role`, `status` (active / cancelled), the original Albanian message |
| `reservations` | `departure_id`, `seats`, `tourist_lang`, `status` (pending / accepted / declined / cancelled) |
| `reports` | `kind` (road / price / pick / village / hazard / cash), town(s), road name and status, price item and amount, place, pick type and pin, village status and free beds, hazard type, ATM / cards / euro, `texts` per language, `reporter_role`, `created_at`, `expires_at` |
| `questions` | tourist question, its Albanian translation, status, the Albanian answer and its translation, who answered |
| `guesthouses`, `licensed_drivers`, `pickup_requests` | the original pickup flow |

Towns are a fixed list in code (`src/lib/sot.ts`) with real, approximate centre coordinates: Tirana, Shkodër, Theth, Valbonë, Berat, Gjirokastër, Sarandë, Ksamil, Himarë, Përmet, Korçë, Durrës, and the quiet villages Razëm, Bogë and Nikç.

Seats: a reservation is planned from the seat count it read, and the database update only lands if that count is unchanged; the loser plans again and is refused. The database also refuses a negative seat count.

## What is demo data

- **Everything a reporter would say is made up and marked "Demo data"**: 13 departures (relative to the time of the last reset), 8 road reports, 27 price reports, 24 local picks (including hidden places and local makers), 8 village cards, 5 hazards, 7 cash cards, 4 questions, the 5 Theth guesthouses and their hosts, and the licensed driver.
- **Town positions are real.** Departure points and pick pins are approximate and labelled **"Demo location"**; road lines simply join two town centres.
- No real business names, no real people, no phone numbers.
- There is no login: anyone with the link can use both sides.

## The team's problem list: covered vs roadmap

Letters as in the team's list. The list names no item under E, so the roadmap-only ideas are grouped there.

| | Problem | Status |
|---|---|---|
| A | Live village status ("Village now": quiet / busy / full, free beds, road and weather) | **Covered** |
| A | Cash and money info ("Bring cash: ~X ALL for N days", ATM, cards, euro, last ATM) | **Covered** |
| A | Host knows who is coming (guest profile before arrival) | Roadmap |
| B | Coordinated pickups (tourists from one bus grouped into shared cars) | Roadmap; today each guest asks their own host, with the three-step backup ladder |
| C | Hazards only locals know (bridge, flood, water cut, dog, ice) | **Covered** |
| C | Spread tourists to quiet neighbouring villages (Razëm, Bogë, Nikç) | **Covered** |
| C | Hidden places (waterfall, cave, swimming spot, secret trail) | **Covered** |
| C | Local economy (local makers: honey, cheese, raki, crafts, guides) | **Covered**, demo data only |
| C | Emergency without signal (offline SOS screen; must not claim 112 works) | Roadmap |
| C | Host's hidden workload ("time saved this week") | **Covered** as an estimate on the reporter view |
| D | Leaving: alternatives when a furgon is full or cancelled | **Covered** (next departure on the same route, or "no report") |
| D | Leaving: "Leaving today" ride-sharing between tourists | Roadmap |
| E | In-app payments without ATM or card terminal | Roadmap |
| E | Selling host products after the season; inviting friends next year | Roadmap |
| E | Tourist reputation and trust signals for hosts | Roadmap |

## Running locally

```sh
npm install
npm run dev
npm test         # vitest: 59 tests (extraction checks, last-seat race, prices, quiet villages, pickup ladder)
npm run lint
```

Server secret (Lovable → Project Settings → Secrets): `DEMO_RESET_PASSCODE`. Until it is set, "Reset demo" refuses and nothing changes.

## Verified, and not verified

Run in a browser by Lovable on 12 Dec: report by text → card → publish → appears live on a second screen; two browsers tapping for the last seat (one ticket, one refusal); driver accepts; driver cancels and the next departure is suggested; "pasdite" asked back; Hebrew texts right-to-left; Ask locals with a cited answer and with "No local report yet" → reporter answers → answer arrives live; a road report published and translated; a hazard published and shown live; a village report without a bed count asked back; village now, quieter villages and the cash card on the Theth page; the Theth pickup link; a voice note using a **synthetic** Albanian voice.

Not verified: a real person speaking into a real phone; two physical phones; the 3D map on low-end phones; "Reset demo" (no passcode set yet); the Albanian interface text and the AI translations have not had a native read.
