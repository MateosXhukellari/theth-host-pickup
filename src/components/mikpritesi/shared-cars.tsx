import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Banknote, Bus, CarFront, CheckCircle2, Clock, Loader2, MapPin, Users } from "lucide-react";
import { useState } from "react";

import { ARRIVAL_CLASS, useArrivals } from "@/hooks/use-arrivals";
import { useSharedPlan } from "@/hooks/use-shared-plan";
import { DRIVER_INBOX } from "@/lib/ladder";
import { arrivalParts, formatLek, type Guesthouse, type PickupRequest } from "@/lib/pickup";
import {
  CLAIM_LABELS,
  claimOptionSchema,
  NEIGHBOUR_SEATS,
  ROAD_LABELS_SQ,
  vehicleSeats,
  type ClaimOption,
  type SharedBus,
  type SharedCar,
  type SharedFleet,
} from "@/lib/shared-cars";
import { claimCar, releaseCar, startDemoBus } from "@/lib/shared-cars.functions";
import { cn } from "@/lib/utils";

import { DemoBadge } from "./brand";
import { hostArrivalPoint } from "./reply-form";

const bigButton =
  "inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl px-4 text-lg font-semibold focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60";

function useInvalidate() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["shared-cars"] }),
      queryClient.invalidateQueries({ queryKey: ["pickup-inbox"] }),
      queryClient.invalidateQueries({ queryKey: ["pickup-request"] }),
    ]);
}

/** "2 makina në vend të 8": cars in the plan against one trip per guesthouse. */
export function savingSq(bus: SharedBus): string {
  return `${bus.cars.length} ${bus.cars.length === 1 ? "makinë" : "makina"} në vend të ${bus.guesthouses}`;
}
export function savingEn(bus: SharedBus): string {
  return `${bus.cars.length} ${bus.cars.length === 1 ? "car" : "cars"} instead of ${bus.guesthouses}`;
}

function costSq(car: SharedCar): string {
  if (car.option === "driver" && car.priceLek !== null) {
    const each = Math.round(car.priceLek / Math.max(1, car.people) / 10) * 10;
    return `${formatLek(car.priceLek)} gjithsej, rreth ${formatLek(each)} për person`;
  }
  if (car.option === "neighbour") return "Vetëm ndarje shpenzimesh, aty ku lejohet";
  return "Pa pagesë për mysafirët";
}

function CarCard({
  car,
  fleet,
  claimant,
  inbox,
  fresh,
}: {
  car: SharedCar;
  fleet: SharedFleet;
  claimant: { id: string; name: string } | null;
  inbox: string | null;
  fresh: boolean;
}) {
  const invalidate = useInvalidate();
  const [problem, setProblem] = useState<string | null>(null);
  const claim = useServerFn(claimCar);
  const release = useServerFn(releaseCar);
  const taking = useMutation({
    mutationFn: (option: ClaimOption) =>
      claim({
        data: { carId: car.id, option, guesthouseId: option === "driver" && inbox === DRIVER_INBOX ? null : (claimant?.id ?? null) },
      }),
    onSuccess: async (result) => {
      setProblem(result.ok ? null : result.message);
      await invalidate();
    },
    onError: () => setProblem("Nuk u ruajt. Provoni përsëri."),
  });
  const giving = useMutation({
    mutationFn: () => release({ data: { carId: car.id } }),
    onSuccess: async (result) => {
      setProblem(result.ok ? null : result.message);
      await invalidate();
    },
    onError: () => setProblem("Nuk u ruajt. Provoni përsëri."),
  });
  const busy = taking.isPending || giving.isPending;
  const fits = (option: ClaimOption) => {
    const seats = vehicleSeats(option, {
      hostSeats: claimant ? (fleet.hostSeats[claimant.id] ?? null) : null,
      driverSeats: fleet.driver?.seats ?? null,
    });
    return seats !== null && seats >= car.people;
  };
  const options = claimOptionSchema.options.filter(
    (option) => (inbox === DRIVER_INBOX ? option === "driver" : true) && fits(option),
  );
  const mine =
    inbox === null ||
    car.claimedById === inbox ||
    (inbox === DRIVER_INBOX && car.option === "driver");

  return (
    <li
      className={cn(
        "space-y-3 rounded-2xl border-2 bg-card p-4 shadow-card",
        car.status === "claimed" ? "border-primary" : "border-border",
        fresh && ARRIVAL_CLASS,
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <CarFront className="size-7 text-primary" aria-hidden="true" />
        <h4 className="text-xl font-semibold">Makina {car.seq}</h4>
        <span className="rounded-full bg-secondary px-3 py-1 text-base font-bold">
          {car.people} nga {fleet.capacity} vende
        </span>
        <span
          className={cn(
            "rounded-full px-3 py-1 text-base font-bold",
            car.status === "claimed" ? "bg-primary text-primary-foreground" : "bg-demo text-demo-foreground",
          )}
        >
          {car.status === "claimed" ? "E marrë" : "Pa shofer ende"}
        </span>
      </div>
      <div>
        <p className="text-sm font-semibold text-muted-foreground">Radha e zbritjes</p>
        <ol className="mt-1 list-decimal space-y-1 pl-6 text-lg">
          {car.riders.map((rider) => (
            <li key={rider.requestId}>
              <span className="font-semibold">{rider.guesthouse}</span>: {rider.people}{" "}
              {rider.people === 1 ? "person" : "persona"} · {rider.km} km,{" "}
              {ROAD_LABELS_SQ[rider.road] ?? rider.road}
            </li>
          ))}
        </ol>
      </div>
      {car.status === "claimed" ? (
        <>
          <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-xl bg-accent p-3 text-accent-foreground">
            <CheckCircle2 className="size-6" aria-hidden="true" />
            <div className="min-w-0 text-lg">
              <p className="font-bold">E mori: {car.claimedName}</p>
              <p>
                {car.vehicle} · {costSq(car)}
              </p>
            </div>
          </div>
          {mine && (
            <button
              type="button"
              disabled={busy}
              onClick={() => giving.mutate()}
              className={cn(bigButton, "border-2 border-destructive text-destructive hover:bg-destructive/10")}
            >
              {giving.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
              Nuk mund të vij më
            </button>
          )}
        </>
      ) : (
        <div className="space-y-2">
          {car.releasedAt !== null && (
            <p className="rounded-xl bg-destructive/10 p-3 text-lg font-semibold text-destructive">
              Kush e kishte marrë nuk mund të vijë më. Makina është përsëri e lirë.
            </p>
          )}
          {inbox !== DRIVER_INBOX && claimant && (
            <p className="text-base text-muted-foreground">
              Po përgjigjeni si: <span className="font-semibold text-foreground">{claimant.name}</span>
            </p>
          )}
          {options.length === 0 && (
            <p className="text-lg">
              Makina juaj nuk mjafton për {car.people} persona. E merr një bujtinë tjetër ose shoferi
              i licencuar.
            </p>
          )}
          {options.map((option) => (
            <button
              key={option}
              type="button"
              disabled={busy}
              onClick={() => taking.mutate(option)}
              className={cn(
                bigButton,
                option === "host"
                  ? "bg-primary text-primary-foreground hover:bg-primary-deep"
                  : "border-2 border-primary text-primary hover:bg-accent",
              )}
            >
              {taking.isPending && taking.variables === option && (
                <Loader2 className="animate-spin" aria-hidden="true" />
              )}
              {inbox === DRIVER_INBOX ? "E marr unë me furgon" : CLAIM_LABELS[option].sq}
              {option === "driver" && fleet.driver && inbox !== DRIVER_INBOX
                ? ` (${formatLek(fleet.driver.priceLek)})`
                : ""}
              {option === "neighbour" ? ` (deri në ${NEIGHBOUR_SEATS} vende)` : ""}
            </button>
          ))}
        </div>
      )}
      {problem && (
        <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-lg font-semibold text-destructive">
          {problem}
        </p>
      )}
    </li>
  );
}

/** The host side, in Albanian: which car takes whom, and one tap to take a car. */
export function SharedCarsPlan({
  inbox,
  guesthouses,
}: {
  inbox: string | null;
  guesthouses: Guesthouse[];
}) {
  const { data } = useSharedPlan();
  const invalidate = useInvalidate();
  const start = useServerFn(startDemoBus);
  const demo = useMutation({ mutationFn: () => start(), onSuccess: invalidate });
  const buses = data?.buses ?? [];
  const fresh = useArrivals(
    buses.flatMap((bus) => bus.cars.map((car) => `${car.id}:${car.status}`)),
  );

  return (
    <section aria-labelledby="shared-cars" className="space-y-3">
      <h2 id="shared-cars" className="flex flex-wrap items-center gap-2 text-2xl font-semibold">
        Makina të përbashkëta <DemoBadge lang="sq" />
      </h2>
      {buses.length === 0 || !data ? (
        <div className="space-y-3 rounded-2xl border border-dashed border-stone bg-card p-4">
          <p className="text-lg text-muted-foreground">
            Kur disa mysafirë vijnë me të njëjtin autobus për bujtina të ndryshme, këtu shfaqet plani:
            sa më pak makina, në vend që secili të dalë veç.
          </p>
          <button
            type="button"
            disabled={demo.isPending}
            onClick={() => demo.mutate()}
            className={cn(bigButton, "border-2 border-primary text-primary hover:bg-accent")}
          >
            {demo.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Bus aria-hidden="true" />}
            Demo: sill një autobus me 15 mysafirë
          </button>
          {demo.isError && (
            <p role="alert" className="text-lg font-semibold text-destructive">
              Autobusi demo nuk u ngarkua. Provoni përsëri.
            </p>
          )}
        </div>
      ) : (
        buses.map((bus) => {
          const taken = bus.cars.filter((car) => car.status === "claimed").length;
          return (
            <div key={bus.key} className="space-y-3">
              <div className="rounded-2xl bg-accent p-4 text-accent-foreground">
                <h3 className="text-xl font-semibold">
                  Autobusi i orës {arrivalParts(bus.at, "sq").time} · {hostArrivalPoint(bus.stop)}
                </h3>
                <p className="mt-1 font-display text-3xl font-semibold">{savingSq(bus)}</p>
                <p className="text-lg">
                  {bus.people} mysafirë për {bus.guesthouses} bujtina · {taken} nga {bus.cars.length}{" "}
                  makina të marra
                </p>
              </div>
              <ul className="space-y-3">
                {bus.cars.map((car) => {
                  const own = guesthouses.find((item) => item.id === inbox);
                  // "Të gjitha" answers as a host in this car, preferably one whose car is big enough.
                  const inCar = car.riders.map((rider) => rider.guesthouseId);
                  const first =
                    guesthouses.find(
                      (item) =>
                        inCar.includes(item.id) && (data.fleet.hostSeats[item.id] ?? 0) >= car.people,
                    ) ?? guesthouses.find((item) => inCar.includes(item.id));
                  const claimant = own ?? (inbox === null ? first : undefined);
                  return (
                    <CarCard
                      key={car.id}
                      car={car}
                      fleet={data.fleet}
                      inbox={inbox}
                      claimant={claimant ? { id: claimant.id, name: claimant.name } : null}
                      fresh={fresh.has(`${car.id}:${car.status}`)}
                    />
                  );
                })}
              </ul>
            </div>
          );
        })
      )}
    </section>
  );
}

function findCar(buses: readonly SharedBus[], requestId: string) {
  for (const bus of buses) {
    for (const car of bus.cars) {
      if (car.riders.some((rider) => rider.requestId === requestId)) return { bus, car };
    }
  }
  return null;
}

/** Whether this request's pickup is a shared car a host has taken. */
export function useSharedSeat(request: PickupRequest | null) {
  const { data } = useSharedPlan();
  return request ? findCar(data?.buses ?? [], request.id) : null;
}

/** The tourist side: who you share with, which car, where and when; honest when it changes. */
export function SharedCarCard({
  request,
  seat,
}: {
  request: PickupRequest;
  seat: { bus: SharedBus; car: SharedCar };
}) {
  const { bus, car } = seat;
  const others = car.people - request.people;
  const confirmed = car.status === "claimed" && request.status === "confirmed";
  const time = arrivalParts(bus.at, "en").time;
  const sharing = `${others} other ${others === 1 ? "guest" : "guests"}`;
  return (
    <section
      aria-labelledby="shared-car-heading"
      className={cn(
        "space-y-3 rounded-2xl border-2 bg-card p-4 shadow-card",
        confirmed ? "border-primary" : "border-gold",
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Users className="size-7 shrink-0 text-primary" aria-hidden="true" />
        <h1 id="shared-car-heading" className="text-2xl leading-tight font-semibold">
          {confirmed ? `You're sharing a car with ${sharing}` : `Shared car planned with ${sharing}`}
        </h1>
        <DemoBadge />
      </div>
      {confirmed ? (
        <dl className="divide-y divide-border text-lg">
          <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 py-2">
            <CarFront className="mt-1 size-5 text-primary" aria-hidden="true" />
            <div>
              <dt className="text-sm text-muted-foreground">Car</dt>
              <dd className="font-semibold">
                {car.option ? CLAIM_LABELS[car.option].en : "Shared car"}
                {car.option === "driver" && car.vehicle ? ` (${car.vehicle})` : ""}
              </dd>
              <dd className="text-sm text-muted-foreground">
                Arranged by the village hosts together · car {car.seq} of {bus.cars.length}
              </dd>
            </div>
          </div>
          <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 py-2">
            <MapPin className="mt-1 size-5 text-primary" aria-hidden="true" />
            <div>
              <dt className="text-sm text-muted-foreground">Pickup point</dt>
              <dd className="font-semibold">{bus.stop}</dd>
            </div>
          </div>
          <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 py-2">
            <Clock className="mt-1 size-5 text-primary" aria-hidden="true" />
            <div>
              <dt className="text-sm text-muted-foreground">Time</dt>
              <dd className="font-semibold">{time}</dd>
            </div>
          </div>
          <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 py-2">
            <Banknote className="mt-1 size-5 text-primary" aria-hidden="true" />
            <div>
              <dt className="text-sm text-muted-foreground">Cost</dt>
              <dd className="font-semibold">
                {car.option === "neighbour"
                  ? "Cost-sharing, where permitted"
                  : request.priceLek === null
                    ? "Included"
                    : `Your share: about ${formatLek(request.priceLek)}`}
              </dd>
              <dd className="text-sm text-muted-foreground">
                {car.option === "driver" && car.priceLek !== null
                  ? `${formatLek(car.priceLek)} for the whole car, split by head count.`
                  : car.option === "neighbour"
                    ? "Only the trip's costs are shared. Ask your host what your share is."
                    : "The hosts are not charging for this pickup."}
              </dd>
            </div>
          </div>
        </dl>
      ) : (
        <div className="space-y-2 text-lg">
          {car.releasedAt !== null && (
            <p className="rounded-xl bg-destructive/10 p-3 font-semibold text-destructive">
              The plan changed: the host who took your car can no longer come. Your pickup is not
              confirmed right now; the hosts are choosing again.
            </p>
          )}
          <p>
            Your bus arrives at {time} with guests for {bus.guesthouses} guesthouses. The hosts plan
            to bring you up together. <strong>No host has taken your car yet</strong>, so nothing is
            confirmed.
          </p>
        </div>
      )}
      <p className="rounded-xl bg-accent p-3 text-lg font-semibold text-accent-foreground">
        {savingEn(bus)} for this bus · {bus.people} guests
      </p>
    </section>
  );
}

/** For the tourist home: buses with a shared-car plan, and a demo guest to follow. */
export function SharedBusList({ onFollow, limit }: { onFollow: (requestId: string) => void; limit: number }) {
  const { data } = useSharedPlan();
  const buses = (data?.buses ?? []).slice(0, limit);
  if (buses.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-stone bg-card p-4 text-lg text-muted-foreground">
        No bus with several guests is on its way right now.
      </p>
    );
  }
  return (
    <ul className="space-y-3">
      {buses.map((bus) => {
        const taken = bus.cars.filter((car) => car.status === "claimed").length;
        const guest = bus.cars.flatMap((car) => car.riders).find((rider) => rider.demo);
        return (
          <li key={bus.key} className="space-y-2 rounded-2xl border border-border bg-card p-4 shadow-card">
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <Bus className="size-5 text-primary" aria-hidden="true" />
              Bus at {arrivalParts(bus.at, "en").time} · {bus.stop} <DemoBadge />
            </p>
            <p className="font-display text-2xl font-semibold">{savingEn(bus)}</p>
            <p className="text-lg">
              {bus.people} guests for {bus.guesthouses} guesthouses ·{" "}
              {taken === bus.cars.length
                ? "every car has a host"
                : `${taken} of ${bus.cars.length} cars taken by a host so far`}
            </p>
            {guest && (
              <button
                type="button"
                onClick={() => onFollow(guest.requestId)}
                className="inline-flex min-h-12 items-center text-base font-semibold text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
              >
                See it as a guest on this bus (demo)
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
