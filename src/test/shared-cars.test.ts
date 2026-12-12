import { describe, expect, it } from "vitest";

import {
  busGroups,
  commitClaim,
  costShares,
  packCars,
  planClaim,
  seatsUsed,
  vehicleSeats,
  type CarState,
  type Rider,
} from "@/lib/shared-cars";

function rider(id: string, people: number, road: string, km: number, at = "2026-12-12T16:30"): Rider {
  return {
    id,
    guesthouseId: `g-${id}`,
    guesthouse: `Bujtina ${id}`,
    village: "theth",
    road,
    km,
    people,
    stop: "Theth centre bus stop",
    at,
  };
}

/** The demo bus: 15 guests for 8 guesthouses on two roads. */
const BUS = [
  rider("a", 2, "north", 2),
  rider("b", 2, "south", 3.5),
  rider("c", 2, "south", 4.5),
  rider("d", 2, "south", 6),
  rider("e", 2, "south", 8),
  rider("f", 2, "north", 1.2),
  rider("g", 2, "north", 3),
  rider("h", 1, "north", 4),
];

describe("shared cars: grouping", () => {
  it("puts 15 guests for 8 guesthouses into 2 cars instead of 8", () => {
    const { cars, unplaced } = packCars(BUS, 8);
    expect(cars).toHaveLength(2);
    expect(unplaced).toEqual([]);
  });

  it("respects each car's seats", () => {
    for (const capacity of [4, 5, 8]) {
      for (const car of packCars(BUS, capacity).cars) {
        expect(seatsUsed(car)).toBeLessThanOrEqual(capacity);
      }
    }
  });

  it("leaves nobody out and puts nobody in two cars", () => {
    for (const capacity of [4, 5, 8]) {
      const seated = packCars(BUS, capacity).cars.flat().map((item) => item.id);
      expect(seated.toSorted()).toEqual(BUS.map((item) => item.id).toSorted());
      expect(new Set(seated).size).toBe(seated.length);
    }
  });

  it("keeps guesthouses on the same road together, nearest dropped first", () => {
    const { cars } = packCars(BUS, 8);
    expect(cars.map((car) => [...new Set(car.map((item) => item.road))])).toEqual([["north"], ["south"]]);
    expect(cars[1]?.map((item) => item.km)).toEqual([3.5, 4.5, 6, 8]);
  });

  it("joins half-empty cars from different roads when they fit in one", () => {
    const { cars } = packCars([rider("a", 3, "north", 2), rider("b", 3, "south", 3)], 8);
    expect(cars).toHaveLength(1);
  });

  it("never splits a party; one too big for any car stays in the normal pickup", () => {
    const { cars, unplaced } = packCars([rider("big", 9, "north", 2), rider("a", 2, "north", 3)], 8);
    expect(unplaced.map((item) => item.id)).toEqual(["big"]);
    expect(cars.flat().map((item) => item.id)).toEqual(["a"]);
  });

  it("groups by stop and by arrivals within 30 minutes; one guest alone is not a group", () => {
    const groups = busGroups([
      rider("a", 2, "north", 2, "2026-12-12T16:30"),
      rider("b", 2, "south", 3, "2026-12-12T16:55"),
      rider("late", 2, "south", 3, "2026-12-12T17:10"),
      { ...rider("other", 2, "south", 3), stop: "Nderlysaj bridge" },
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.riders.map((item) => item.id)).toEqual(["a", "b"]);
  });

  it("splits a car's price by head count", () => {
    const shares = costShares(2000, [
      { id: "a", people: 2 },
      { id: "b", people: 6 },
    ]);
    expect(shares.get("a")).toBe(500);
    expect(shares.get("b")).toBe(1500);
    expect(costShares(null, [{ id: "a", people: 2 }]).get("a")).toBeNull();
  });
});

describe("shared cars: taking a car", () => {
  const open: CarState = { status: "open", people: 7 };

  it("gives a car to only one of two hosts who tap at the same moment", () => {
    // Both read the same open car and both plan to take it.
    const first = planClaim(open, 8);
    const second = planClaim(open, 8);
    expect(first.ok && second.ok).toBe(true);

    const afterFirst = commitClaim(open, first);
    expect(afterFirst?.status).toBe("claimed");
    // The second write was planned for an open car; it is taken now, so it does not land.
    expect(afterFirst && commitClaim(afterFirst, second)).toBeNull();
    expect(afterFirst && planClaim(afterFirst, 8)).toEqual({ ok: false, problem: "taken" });
  });

  it("refuses a vehicle with too few seats, or none", () => {
    expect(planClaim(open, 4)).toEqual({ ok: false, problem: "too_small" });
    expect(planClaim(open, null)).toEqual({ ok: false, problem: "no_vehicle" });
    expect(vehicleSeats("neighbour", { hostSeats: 8, driverSeats: 8 })).toBe(4);
    expect(vehicleSeats("host", { hostSeats: null, driverSeats: 8 })).toBeNull();
  });
});
