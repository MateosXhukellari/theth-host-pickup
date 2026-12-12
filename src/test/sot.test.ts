import { describe, expect, it } from "vitest";

import {
  commitSeats,
  departureInstant,
  handledThisWeek,
  layersOf,
  nextOnRoute,
  planReserve,
  quieterNearby,
  type Report,
  priceStats,
  reportText,
  ticketState,
  tiraneToIso,
  upcoming,
  type Departure,
  type SeatState,
} from "@/lib/sot";
import { checkAnswer } from "@/lib/sot-ask";
import {
  draftSchema,
  draftToForm,
  groundDraft,
  isVagueTime,
  missingFields,
  type Draft,
} from "@/lib/sot-draft";

const NOW = Date.parse("2026-12-12T09:00:00Z");
const SOON = "2026-12-12T09:30:00Z";

function draft(fields: Partial<Draft>): Draft {
  return draftSchema.parse({
    kind: "departure",
    from_town: null,
    to_town: null,
    time: null,
    time_quote: null,
    day: null,
    timing: null,
    point: null,
    seats: null,
    seats_quote: null,
    amount_lek: null,
    amount_quote: null,
    road_name: null,
    road_status: null,
    price_item: null,
    place: null,
    pick_type: null,
    note: null,
    best_time: null,
    village_status: null,
    free_beds: null,
    hazard_type: null,
    has_atm: null,
    takes_cards: null,
    takes_euro: null,
    ...fields,
  });
}

describe("extraction validation", () => {
  const message = "Nisem për Berat në 10:30 nga Sheshi Shqiponja, kam 6 vende, 600 lekë";

  it("keeps what the driver said and asks for nothing more", () => {
    const read = groundDraft(
      draft({
        to_town: "berat",
        time: "10:30",
        time_quote: "në 10:30",
        timing: "scheduled",
        point: "Sheshi Shqiponja",
        seats: 6,
        seats_quote: "6 vende",
        amount_lek: 600,
        amount_quote: "600 lekë",
      }),
      message,
    );
    const form = draftToForm(read, "tirana");
    expect(form).toMatchObject({
      kind: "departure",
      fromTown: "tirana",
      toTown: "berat",
      time: "10:30",
      point: "Sheshi Shqiponja",
      seats: "6",
      amount: "600",
    });
    expect(form && missingFields(form)).toEqual([]);
  });

  it("asks back for a vague time like 'pasdite' instead of guessing one", () => {
    const vague = "Nisem për Berat pasdite nga Sheshi Shqiponja, kam 6 vende, 600 lekë";
    const read = groundDraft(
      draft({
        to_town: "berat",
        time: "15:00",
        time_quote: "pasdite",
        timing: "scheduled",
        point: "Sheshi Shqiponja",
        seats: 6,
        seats_quote: "6 vende",
        amount_lek: 600,
        amount_quote: "600 lekë",
      }),
      vague,
    );
    expect(read.time).toBeNull();
    const form = draftToForm(read, "tirana");
    expect(form && missingFields(form)).toEqual(["time"]);
    expect(isVagueTime("pasdite")).toBe(true);
    expect(isVagueTime("në 3 pasdite")).toBe(false);
    expect(isVagueTime("dhjetë e gjysmë")).toBe(false);
  });

  it("drops a time, seat count or price the message never states", () => {
    const read = groundDraft(
      draft({
        to_town: "berat",
        time: "10:30",
        time_quote: "në 10:30",
        seats: 8,
        seats_quote: "8 vende",
        amount_lek: 700,
        amount_quote: null,
      }),
      "Nisem për Berat nga Sheshi Shqiponja",
    );
    expect(read.time).toBeNull();
    expect(read.seats).toBeNull();
    expect(read.amount_lek).toBeNull();
  });

  it("turns one malformed field into a question, not a failed draft", () => {
    const read = draftSchema.parse({ ...draft({}), seats: 900, to_town: "paris", time: 1030 });
    expect(read.seats).toBeNull();
    expect(read.to_town).toBeNull();
    expect(read.time).toBeNull();
  });

  it("lists what each kind of report still needs", () => {
    const empty = draftToForm(draft({ kind: "road" }), "shkoder");
    expect(empty && missingFields(empty)).toEqual(["roadName", "roadStatus", "note"]);
    const price = draftToForm(draft({ kind: "price", price_item: "furgon", amount_lek: 600 }), "tirana");
    expect(price && missingFields(price)).toEqual(["toTown"]);
    expect(draftToForm(draft({ kind: "unclear" }), "tirana")).toBeNull();
  });
});

describe("last seat", () => {
  const lastSeat: SeatState = { status: "active", seatsLeft: 1, seatsTotal: 14, departsAt: SOON };

  it("gives the last seat to only one of two tourists who tap at the same moment", () => {
    // Both read the same state and both plan to take the seat.
    const first = planReserve(lastSeat, 1, NOW);
    const second = planReserve(lastSeat, 1, NOW);
    expect(first.ok && second.ok).toBe(true);

    const afterFirst = commitSeats(lastSeat, first);
    expect(afterFirst?.seatsLeft).toBe(0);
    // The second write was planned for one seat left; the furgon now has none, so it does not land.
    expect(afterFirst && commitSeats(afterFirst, second)).toBeNull();
    // Planning again from the new state refuses the second tourist.
    expect(afterFirst && planReserve(afterFirst, 1, NOW)).toEqual({ ok: false, problem: "full" });
  });

  it("never plans below zero, on a cancelled furgon or after it has left", () => {
    expect(planReserve({ ...lastSeat, seatsLeft: 2 }, 3, NOW)).toEqual({ ok: false, problem: "not_enough" });
    expect(planReserve({ ...lastSeat, status: "cancelled" }, 1, NOW)).toEqual({ ok: false, problem: "cancelled" });
    expect(planReserve({ ...lastSeat, departsAt: "2026-12-12T08:59:00Z" }, 1, NOW)).toEqual({
      ok: false,
      problem: "departed",
    });
  });
});

function departure(fields: Partial<Departure>): Departure {
  return {
    id: "a",
    from: "tirana",
    to: "berat",
    timing: "scheduled",
    departsAt: SOON,
    pointName: "Sheshi Shqiponja",
    lat: 41.33,
    lng: 19.8,
    seatsTotal: 6,
    seatsLeft: 6,
    fareLek: 600,
    role: "driver",
    status: "active",
    isDemo: false,
    createdAt: "2026-12-12T08:50:00Z",
    ...fields,
  };
}

describe("departures", () => {
  it("drops departures once their time has passed", () => {
    const list = [departure({ id: "gone", departsAt: "2026-12-12T08:59:00Z" }), departure({ id: "next" })];
    expect(upcoming(list, NOW).map((item) => item.id)).toEqual(["next"]);
  });

  it("suggests the next furgon on the same route with enough seats after a cancellation", () => {
    const cancelled = departure({ id: "a", status: "cancelled" });
    const list = [
      cancelled,
      departure({ id: "other-route", to: "shkoder", departsAt: "2026-12-12T09:40:00Z" }),
      departure({ id: "full", seatsLeft: 0, departsAt: "2026-12-12T09:45:00Z" }),
      departure({ id: "later", departsAt: "2026-12-12T12:00:00Z" }),
      departure({ id: "sooner", departsAt: "2026-12-12T10:00:00Z" }),
    ];
    expect(nextOnRoute(list, cancelled, 1, NOW)?.id).toBe("sooner");
    expect(nextOnRoute([cancelled], cancelled, 1, NOW)).toBeNull();
  });

  it("shows a cancelled departure on the ticket even when the driver had accepted", () => {
    expect(ticketState({ status: "accepted" }, departure({ status: "cancelled" }), NOW)).toBe("departure_cancelled");
    expect(ticketState({ status: "pending" }, departure({}), NOW)).toBe("pending");
    expect(ticketState({ status: "accepted" }, departure({}), NOW)).toBe("confirmed");
  });

  it("reads a reporter's clock time as Albanian time", () => {
    expect(tiraneToIso("2026-12-12T10:30")).toBe("2026-12-12T09:30:00.000Z");
    expect(tiraneToIso("2026-07-01T10:30")).toBe("2026-07-01T08:30:00.000Z");
    expect(departureInstant("tomorrow", "9:05", new Date(NOW))).toBe("2026-12-13T08:05:00.000Z");
    expect(departureInstant("today", "pasdite", new Date(NOW))).toBeNull();
  });
});

describe("fair prices", () => {
  it("gives the median and range of the reports", () => {
    expect(priceStats([2500, 2000, 2200, 2500])).toEqual({ median: 2350, min: 2000, max: 2500, count: 4 });
    expect(priceStats([600, 500, 600])).toEqual({ median: 600, min: 500, max: 600, count: 3 });
    expect(priceStats([])).toBeNull();
  });
});

describe("ask locals", () => {
  const known = [{ ref: "R1", label: "Furgon Tirana → Berat", role: "driver" as const, reportedAt: SOON }];

  it("accepts an answer only when it cites a report it was given", () => {
    const answer = { answerable: true, answer: "At 10:30.", cited: ["R1"], question_sq: "" };
    expect(checkAnswer(answer, known)?.cited).toHaveLength(1);
    expect(checkAnswer({ ...answer, cited: ["R9"] }, known)).toBeNull();
    expect(checkAnswer({ ...answer, cited: [] }, known)).toBeNull();
    expect(checkAnswer({ ...answer, answerable: false }, known)).toBeNull();
  });
});

describe("tourist view", () => {
  it("shows every layer unless the link names some", () => {
    expect(layersOf(undefined)).toEqual(["furgons", "roads", "prices", "picks"]);
    expect(layersOf("roads,nonsense")).toEqual(["roads"]);
  });

  it("falls back to English, then Albanian, while a translation is missing", () => {
    const texts = { sq: { note: "E hapur", extra: "" }, en: { note: "Open", extra: "" } };
    expect(reportText({ texts }, "he")).toMatchObject({ note: "Open", lang: "en", pending: true });
    expect(reportText({ texts: { sq: texts.sq } }, "de")).toMatchObject({ note: "E hapur", lang: "sq" });
    expect(reportText({ texts }, "en")).toMatchObject({ note: "Open", pending: false });
  });
});

function village(town: Report["town"], status: Report["villageStatus"], beds: number): Report {
  return {
    id: town,
    kind: "village",
    town,
    toTown: null,
    role: "host",
    roadName: null,
    roadStatus: null,
    priceItem: null,
    amountLek: null,
    place: null,
    pickType: null,
    lat: null,
    lng: null,
    villageStatus: status,
    freeBeds: beds,
    hazardType: null,
    hasAtm: null,
    takesCards: null,
    takesEuro: null,
    helpCar: null,
    helpOffroad: null,
    helpFirstAid: null,
    texts: {},
    isDemo: true,
    createdAt: SOON,
    expiresAt: SOON,
  };
}

describe("quiet neighbouring villages", () => {
  const reports = [
    village("theth", "full", 0),
    village("boge", "quiet", 9),
    village("razem", "quiet", 6),
    village("valbone", "busy", 3),
    village("nikc", "quiet", 0),
    village("permet", "quiet", 15),
  ];

  it("suggests only nearby villages reported quiet with free beds, nearest first", () => {
    expect(quieterNearby("theth", reports).map((option) => option.town)).toEqual(["boge", "razem"]);
  });

  it("suggests nothing for a quiet village or one without a report", () => {
    expect(quieterNearby("boge", reports)).toEqual([]);
    expect(quieterNearby("shkoder", reports)).toEqual([]);
  });
});

describe("village, hazard and cash reports", () => {
  it("asks for what a host did not say", () => {
    const now = draftToForm(draft({ kind: "village", village_status: "full" }), "theth");
    expect(now && missingFields(now)).toEqual(["beds", "note"]);
    const hazard = draftToForm(draft({ kind: "hazard", note: "Dy dërrasa janë thyer" }), "theth");
    expect(hazard && missingFields(hazard)).toEqual(["hazardType", "place"]);
    const cash = draftToForm(draft({ kind: "cash", has_atm: false, takes_cards: false }), "theth");
    expect(cash && missingFields(cash)).toEqual(["euro", "place", "amount"]);
  });

  it("drops a bed count the message never states", () => {
    const read = groundDraft(draft({ kind: "village", free_beds: 4 }), "Fshati është qetë sonte");
    expect(read.free_beds).toBeNull();
    expect(groundDraft(draft({ kind: "village", free_beds: 4 }), "Kemi 4 shtretër").free_beds).toBe(4);
  });
});

const reservation = (status: "accepted" | "pending", createdAt: string) => ({
  id: createdAt,
  departureId: "a",
  seats: 1,
  touristLang: "en" as const,
  status,
  createdAt,
});

describe("host workload", () => {
  it("counts only what was handled in the last 7 days", () => {
    const handled = handledThisWeek(
      {
        reservations: [
          reservation("accepted", "2026-12-11T10:00:00Z"),
          reservation("accepted", "2026-12-01T10:00:00Z"),
          reservation("pending", "2026-12-12T08:00:00Z"),
        ],
        questions: [],
      },
      ["2026-12-10T09:00:00Z", "2026-11-20T09:00:00Z"],
      NOW,
    );
    expect(handled).toEqual({ reservations: 1, questions: 0, pickups: 1, minutes: 7 });
  });
});

function helper(town: Report["town"], expiresAt: string): Report {
  return {
    ...village(town, null, 0),
    id: `${town}-${expiresAt}`,
    kind: "helper",
    helpCar: true,
    helpOffroad: town === "theth",
    helpFirstAid: false,
    expiresAt,
  };
}

describe("SOS", () => {
  it("writes the Albanian message from the tourist's choices, with its meaning", async () => {
    const { sosMessage, smsLink, sosReports } = await import("@/lib/sos");
    const message = sosMessage({ injury: "leg", place: "trail", people: 3, town: "theth" });
    expect(message.sq).toBe(
      "NDIHMË! Një person nuk mund të ecë. Ndodhemi në shteg, mbi fshat, në zonën e Theth. Gjithsej: 3 persona. Ju lutem na ndihmoni: thirrni mjekun ose na çoni me makinë.",
    );
    expect(message.en).toContain("One person cannot walk. We are on the trail above the village, in the Theth area. In total: 3 people.");
    expect(sosMessage({ injury: "lost", place: "here", people: 4, town: "boge" }).sq).toContain("4 ose më shumë persona");
    expect(smsLink("NDIHMË! Urë")).toBe("sms:?&body=NDIHM%C3%8B!%20Ur%C3%AB");

    // Only unexpired reports from the same village count.
    const found = sosReports(
      [helper("theth", "2026-12-12T20:00:00Z"), helper("theth", "2026-12-12T08:00:00Z"), helper("boge", "2026-12-12T20:00:00Z")],
      "theth",
      NOW,
    );
    expect(found).toMatchObject({ withCar: 1, withOffroad: 1, withFirstAid: 0, signal: null });
  });
});
