import { supabaseAdmin } from "@/integrations/supabase/client.server";

import { parseHistory } from "./ladder";
import { arrivalParts, DEFAULT_ARRIVAL_POINT, tiraneNow, touristLangSchema } from "./pickup";
import { publicClient } from "./pickup.server";
import {
  busGroups,
  CLAIM_LABELS,
  CLAIM_PROBLEMS_SQ,
  claimOptionSchema,
  costShares,
  DEFAULT_CAR_SEATS,
  packCars,
  planClaim,
  sameBus,
  seatsUsed,
  sharedReply,
  sharedReplySq,
  vehicleSeats,
  type ClaimInput,
  type Rider,
  type SharedBus,
  type SharedCar,
  type SharedFleet,
  type SharedPlan,
  type SharedResult,
} from "./shared-cars";

/** Shared cars: reading the plan, re-planning when requests change, and taking or giving back a car. */

type Client = ReturnType<typeof publicClient>;

function localAt(value: string): string {
  return value.slice(0, 16).replace(" ", "T");
}

async function loadAll(client: Client) {
  // Buses from the last two hours on; older ones have arrived.
  const cutoff = tiraneNow(new Date(Date.now() - 2 * 3_600_000));
  const [requests, guesthouses, cars, drivers] = await Promise.all([
    client
      .from("pickup_requests")
      .select("id, guesthouse_id, arrival_point, arrival_at, people, status, shared_car_id, is_demo_bus")
      .gte("arrival_at", cutoff)
      .in("status", ["waiting", "confirmed"])
      .limit(400),
    client.from("guesthouses").select("id, name, host_name, distance_km, village, road, car_seats"),
    client.from("shared_cars").select("*").gte("bus_at", cutoff).order("seq").limit(200),
    client
      .from("licensed_drivers")
      .select("name, vehicle, price_lek, seats")
      .order("sort_order")
      .limit(1)
      .maybeSingle(),
  ]);
  for (const result of [requests, guesthouses, cars, drivers]) {
    if (result.error) throw new Error(result.error.message);
  }
  const houses = new Map((guesthouses.data ?? []).map((row) => [row.id, row]));
  const driver = drivers.data
    ? {
        name: drivers.data.name,
        vehicle: drivers.data.vehicle,
        seats: drivers.data.seats,
        priceLek: drivers.data.price_lek,
      }
    : null;
  const fleet: SharedFleet = {
    capacity: Math.max(
      driver?.seats ?? 0,
      ...(guesthouses.data ?? []).map((row) => row.car_seats ?? 0),
    ) || DEFAULT_CAR_SEATS,
    driver,
    hostSeats: Object.fromEntries((guesthouses.data ?? []).map((row) => [row.id, row.car_seats])),
  };
  const riders = (requests.data ?? []).flatMap((row) => {
    const house = houses.get(row.guesthouse_id);
    if (!house) return [];
    const rider: Rider = {
      id: row.id,
      guesthouseId: house.id,
      guesthouse: house.name,
      village: house.village,
      road: house.road,
      km: house.distance_km,
      people: row.people,
      stop: row.arrival_point,
      at: localAt(row.arrival_at),
    };
    return [{ rider, status: row.status, carId: row.shared_car_id, demo: row.is_demo_bus }];
  });
  return { riders, cars: cars.data ?? [], houses, fleet };
}

export async function fetchSharedPlan(): Promise<SharedPlan> {
  const { riders, cars, fleet } = await loadAll(publicClient());
  const buses = new Map<string, SharedBus>();
  for (const row of cars) {
    const inCar = riders
      .filter((item) => item.carId === row.id)
      .toSorted(
        (a, b) => a.rider.road.localeCompare(b.rider.road) || a.rider.km - b.rider.km,
      );
    if (inCar.length === 0) continue;
    const car: SharedCar = {
      id: row.id,
      seq: row.seq,
      status: row.status === "claimed" ? "claimed" : "open",
      option: claimOptionSchema.nullable().catch(null).parse(row.claim_option),
      claimedById: row.claimed_by,
      claimedName: row.claimed_name,
      vehicle: row.vehicle,
      priceLek: row.price_lek,
      releasedAt: row.released_at,
      people: seatsUsed(inCar.map((item) => item.rider)),
      riders: inCar.map((item) => ({
        requestId: item.rider.id,
        guesthouseId: item.rider.guesthouseId,
        guesthouse: item.rider.guesthouse,
        people: item.rider.people,
        road: item.rider.road,
        km: item.rider.km,
        demo: item.demo,
      })),
    };
    const bus = buses.get(row.bus_key) ?? {
      key: row.bus_key,
      stop: row.stop,
      at: localAt(row.bus_at),
      people: 0,
      guesthouses: 0,
      cars: [],
    };
    bus.cars.push(car);
    buses.set(row.bus_key, bus);
  }
  const list = [...buses.values()].map((bus) => ({
    ...bus,
    people: seatsUsed(bus.cars),
    guesthouses: new Set(bus.cars.flatMap((car) => car.riders.map((rider) => rider.guesthouseId)))
      .size,
  }));
  return { buses: list.toSorted((a, b) => a.at.localeCompare(b.at)), fleet };
}

/**
 * Brings the plan in line with the requests as they are now. Guests in a car a host has taken
 * stay there; everyone still waiting is packed again into the open cars.
 */
export async function replanSharedCars(): Promise<void> {
  const { riders, cars, fleet } = await loadAll(supabaseAdmin);
  const claimed = new Set(cars.filter((car) => car.status === "claimed").map((car) => car.id));
  const seated = riders.filter(
    (item) => item.status === "confirmed" && item.carId !== null && claimed.has(item.carId),
  );
  const seatedIds = new Set(seated.map((item) => item.rider.id));
  const waiting = riders.filter((item) => item.status === "waiting");
  const want = new Map<string, string>();
  for (const item of seated) if (item.carId) want.set(item.rider.id, item.carId);
  const kept = new Set<string>();

  const groups = busGroups([...seated, ...waiting].map((item) => item.rider));
  for (const group of groups) {
    const groupCars = cars.filter((car) =>
      sameBus({ stop: car.stop, at: localAt(car.bus_at) }, group),
    );
    const busKey = groupCars[0]?.bus_key ?? `${group.village}|${group.stop}|${group.at}`;
    const open = groupCars.filter((car) => car.status === "open");
    let nextSeq = Math.max(0, ...groupCars.map((car) => car.seq)) + 1;
    const packs = packCars(
      group.riders.filter((rider) => !seatedIds.has(rider.id)),
      fleet.capacity,
    ).cars;
    for (const [index, pack] of packs.entries()) {
      let carId = open[index]?.id;
      if (!carId) {
        const created = await supabaseAdmin
          .from("shared_cars")
          .insert({ bus_key: busKey, stop: group.stop, bus_at: group.at, seq: nextSeq })
          .select("id")
          .maybeSingle();
        nextSeq += 1;
        // Another re-plan made the same car at the same moment; it will also seat the guests.
        if (created.error || !created.data) continue;
        carId = created.data.id;
      }
      kept.add(carId);
      for (const rider of pack) want.set(rider.id, carId);
    }
  }

  for (const item of riders) {
    const target = want.get(item.rider.id) ?? null;
    if (item.carId === target) continue;
    const { error } = await supabaseAdmin
      .from("pickup_requests")
      .update({ shared_car_id: target })
      .eq("id", item.rider.id);
    if (error) throw new Error(error.message);
  }
  const used = new Set(want.values());
  const gone = cars.filter((car) => !kept.has(car.id) && !used.has(car.id)).map((car) => car.id);
  if (gone.length > 0) {
    const { error } = await supabaseAdmin.from("shared_cars").delete().in("id", gone);
    if (error) throw new Error(error.message);
  }
}

/** Re-plans after a pickup request changed; a failed re-plan never fails the request itself. */
export async function replanQuietly(): Promise<void> {
  try {
    await replanSharedCars();
  } catch (error) {
    console.error("Shared car re-plan failed", error);
  }
}

export async function claimSharedCar(input: ClaimInput): Promise<SharedResult> {
  const [car, riders, house, drivers] = await Promise.all([
    supabaseAdmin.from("shared_cars").select("*").eq("id", input.carId).maybeSingle(),
    supabaseAdmin
      .from("pickup_requests")
      .select("id, people, tier, tier_history, tourist_lang")
      .eq("shared_car_id", input.carId)
      .eq("status", "waiting"),
    input.guesthouseId === null
      ? Promise.resolve({ data: null, error: null })
      : supabaseAdmin
          .from("guesthouses")
          .select("id, name, host_name, car_seats")
          .eq("id", input.guesthouseId)
          .maybeSingle(),
    supabaseAdmin
      .from("licensed_drivers")
      .select("name, vehicle, price_lek, seats")
      .order("sort_order")
      .limit(1)
      .maybeSingle(),
  ]);
  if (car.error) throw new Error(car.error.message);
  if (riders.error) throw new Error(riders.error.message);
  if (!car.data) return { ok: false, message: "Kjo makinë nuk është më në plan." };
  if (input.option !== "driver" && !house.data) {
    return { ok: false, message: "Zgjidhni bujtinën tuaj fillimisht." };
  }
  const driver = drivers.data;
  const people = seatsUsed(riders.data);
  const plan = planClaim(
    { status: car.data.status === "claimed" ? "claimed" : "open", people },
    vehicleSeats(input.option, {
      hostSeats: house.data?.car_seats ?? null,
      driverSeats: driver?.seats ?? null,
    }),
  );
  if (!plan.ok) return { ok: false, message: CLAIM_PROBLEMS_SQ[plan.problem] };

  const who =
    input.option === "driver"
      ? `${driver?.name ?? "Shoferi"} (shofer i licencuar)`
      : input.option === "host"
        ? `${house.data?.host_name ?? ""} (${house.data?.name ?? ""})`
        : `Fqinj i ${house.data?.name ?? "bujtinës"}`;
  const vehicle =
    input.option === "driver" && driver ? driver.vehicle : CLAIM_LABELS[input.option].vehicleSq;
  const priceLek = input.option === "driver" && driver ? driver.price_lek : null;
  const at = new Date().toISOString();

  // Only one host can take a car: the UPDATE applies only while it is still open.
  const won = await supabaseAdmin
    .from("shared_cars")
    .update({
      status: plan.next.status,
      claim_option: input.option,
      claimed_by: house.data?.id ?? null,
      claimed_name: who,
      vehicle,
      price_lek: priceLek,
      claimed_at: at,
    })
    .eq("id", input.carId)
    .eq("status", plan.guard.status)
    .select("id")
    .maybeSingle();
  if (won.error) throw new Error(won.error.message);
  if (!won.data) return { ok: false, message: CLAIM_PROBLEMS_SQ.taken };

  const time = arrivalParts(localAt(car.data.bus_at), "sq").time;
  const stopSq =
    car.data.stop === DEFAULT_ARRIVAL_POINT
      ? "Stacioni i autobusit në qendër të Thethit"
      : car.data.stop;
  const shares = costShares(priceLek, riders.data);
  for (const rider of riders.data) {
    const lang = touristLangSchema.catch("en").parse(rider.tourist_lang);
    const { error } = await supabaseAdmin
      .from("pickup_requests")
      .update({
        status: "confirmed",
        reply_option: input.option,
        meeting_point: car.data.stop,
        pickup_time: time,
        vehicle,
        price_lek: shares.get(rider.id) ?? null,
        reply_sq: sharedReplySq(stopSq, time),
        reply_en: sharedReply(lang, car.data.stop, time),
        replied_at: at,
        tier_history: [
          ...parseHistory(rider.tier_history),
          { tier: rider.tier, role: "host", who, event: "confirmed", option: input.option, at },
        ],
      })
      .eq("id", rider.id)
      .eq("status", "waiting")
      .eq("shared_car_id", input.carId);
    if (error) throw new Error(error.message);
  }
  await replanQuietly();
  return { ok: true };
}

/** The host who took a car can no longer come: the car is open again and its guests wait again. */
export async function releaseSharedCar(carId: string): Promise<SharedResult> {
  const at = new Date().toISOString();
  const freed = await supabaseAdmin
    .from("shared_cars")
    .update({
      status: "open",
      claim_option: null,
      claimed_by: null,
      vehicle: null,
      price_lek: null,
      claimed_at: null,
      released_at: at,
    })
    .eq("id", carId)
    .eq("status", "claimed")
    .select("claimed_name")
    .maybeSingle();
  if (freed.error) throw new Error(freed.error.message);
  if (!freed.data) return { ok: false, message: CLAIM_PROBLEMS_SQ.not_claimed };
  const riders = await supabaseAdmin
    .from("pickup_requests")
    .select("id, tier, tier_history")
    .eq("shared_car_id", carId)
    .eq("status", "confirmed");
  if (riders.error) throw new Error(riders.error.message);
  for (const rider of riders.data) {
    const { error } = await supabaseAdmin
      .from("pickup_requests")
      .update({
        status: "waiting",
        reply_option: null,
        meeting_point: null,
        pickup_time: null,
        vehicle: null,
        price_lek: null,
        reply_sq: null,
        reply_en: null,
        replied_at: null,
        tier_history: [
          ...parseHistory(rider.tier_history),
          {
            tier: rider.tier,
            role: "host",
            who: freed.data.claimed_name ?? "Mikpritësi",
            event: "withdrew",
            at,
          },
        ],
      })
      .eq("id", rider.id)
      .eq("status", "confirmed");
    if (error) throw new Error(error.message);
  }
  await replanQuietly();
  return { ok: true };
}

/** People per demo guesthouse, in sort order: 15 guests for 8 guesthouses. */
const DEMO_PARTIES = [2, 2, 2, 2, 2, 2, 2, 1];

/** One demo bus into Theth about 90 minutes from now, unless one is already on its way. */
export async function loadDemoBus(): Promise<SharedResult> {
  const nowLocal = tiraneNow(new Date());
  const existing = await supabaseAdmin
    .from("pickup_requests")
    .select("id", { count: "exact", head: true })
    .eq("is_demo_bus", true)
    .gt("arrival_at", nowLocal)
    .in("status", ["waiting", "confirmed"]);
  if (existing.error) throw new Error(existing.error.message);
  if ((existing.count ?? 0) === 0) {
    const houses = await supabaseAdmin
      .from("guesthouses")
      .select("id, name, host_name")
      .order("sort_order")
      .limit(DEMO_PARTIES.length);
    if (houses.error) throw new Error(houses.error.message);
    const slot = Math.ceil((Date.now() + 90 * 60_000) / 1_800_000) * 1_800_000;
    const arrival = tiraneNow(new Date(slot));
    const when = arrivalParts(arrival, "sq");
    const at = new Date().toISOString();
    const { error } = await supabaseAdmin.from("pickup_requests").insert(
      houses.data.map((house, index) => {
        const people = DEMO_PARTIES[index] ?? 1;
        return {
          guesthouse_id: house.id,
          arrival_point: DEFAULT_ARRIVAL_POINT,
          arrival_at: arrival,
          people,
          luggage: "small",
          note: "",
          is_demo_bus: true,
          request_sq: `Përshëndetje ${house.host_name}! Jemi ${people} ${people === 1 ? "person" : "persona"} dhe mbërrijmë me autobus në qendër të Thethit ${when.date}, në orën ${when.time}. A mund të na marrë dikush? (Mysafir demo)`,
          request_en: `Hello ${house.host_name}! We are ${people} ${people === 1 ? "person" : "people"} arriving by bus at Theth centre at ${when.time}. Could someone pick us up? (Demo guest)`,
          tier_history: [{ tier: 1, role: "host", who: house.host_name, event: "asked", at }],
        };
      }),
    );
    if (error) throw new Error(error.message);
  }
  await replanSharedCars();
  return { ok: true };
}

/** After a demo reset: no old cars, fresh SOS demo reports and a fresh demo bus. */
export async function afterDemoReset(): Promise<void> {
  const cleared = await supabaseAdmin.from("shared_cars").delete().not("id", "is", null);
  if (cleared.error) console.error("Shared cars were not cleared", cleared.error.message);
  const seeded = await supabaseAdmin.rpc("seed_sos_demo");
  if (seeded.error) console.error("SOS demo reports were not put back", seeded.error.message);
  await loadDemoBus();
}
