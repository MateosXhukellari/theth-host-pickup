import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, MapPin, Minus, Plus } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ARRIVAL_CLASS } from "@/hooks/use-arrivals";
import { tiraneClock } from "@/lib/ladder";
import { formatLek, type TouristLang } from "@/lib/pickup";
import { seatsWord, timingLabel, townName, type Departure } from "@/lib/sot";
import { reserveSeat } from "@/lib/sot.functions";
import { cn } from "@/lib/utils";

import { DemoLocation, ReportedBy } from "./report-cards";

/** One furgon on the board, with the one-tap reservation. */
export function DepartureCard({
  departure,
  lang,
  now,
  fresh,
  alternative = null,
  onReserved,
}: {
  departure: Departure;
  lang: TouristLang;
  now: number;
  fresh: boolean;
  /** The next furgon on the same route, shown when this one is full or cancelled. */
  alternative?: Departure | null;
  onReserved: (reservationId: string) => void;
}) {
  const queryClient = useQueryClient();
  const [wanted, setWanted] = useState(1);
  const [problem, setProblem] = useState<string | null>(null);
  const reserve = useServerFn(reserveSeat);
  const mutation = useMutation({
    mutationFn: reserve,
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["sot"] });
      if (result.ok) onReserved(result.id);
      else setProblem(result.message);
    },
    onError: () => setProblem("The seat could not be reserved. Please try again."),
  });

  const cancelled = departure.status === "cancelled";
  const full = departure.seatsLeft <= 0;
  const seats = Math.min(wanted, Math.max(1, departure.seatsLeft));
  const route = `${townName(departure.from)} → ${townName(departure.to)}`;

  return (
    <li
      data-departure={departure.id}
      className={cn(
        "space-y-3 rounded-2xl border-2 bg-card p-4 shadow-card",
        cancelled ? "border-destructive/60" : "border-border",
        fresh && ARRIVAL_CLASS,
      )}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h3 className="text-2xl leading-tight font-semibold">{route}</h3>
          <p className="mt-1 text-lg font-semibold">
            {timingLabel(departure.timing, departure.departsAt)}
          </p>
        </div>
        <p className="shrink-0 text-right">
          <span className="block text-2xl font-bold tabular-nums">{formatLek(departure.fareLek)}</span>
          <span className="text-sm text-muted-foreground">per seat</span>
        </p>
      </div>

      <p className="flex flex-wrap items-center gap-2 text-base">
        <MapPin className="size-5 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0 font-medium" lang="sq">
          {departure.pointName}
        </span>
        <DemoLocation />
      </p>

      {cancelled ? (
        <p className="rounded-xl bg-destructive/10 p-3 text-lg font-bold text-destructive">
          Cancelled by the driver
        </p>
      ) : (
        <p
          className={cn(
            "text-xl font-bold",
            full ? "text-destructive" : departure.seatsLeft === 1 ? "text-destructive" : "text-primary",
          )}
        >
          {full
            ? "Full, no seats left"
            : departure.seatsLeft === 1
              ? "Last seat"
              : `${departure.seatsLeft} seats left`}
          <span className="text-base font-normal text-muted-foreground">
            {" "}
            of {departure.seatsTotal}
          </span>
        </p>
      )}

      {(cancelled || full) && (
        <p className="rounded-xl bg-secondary p-3 text-base">
          {alternative ? (
            <>
              <span className="font-semibold">Next on this route: </span>
              {timingLabel(alternative.timing, alternative.departsAt)} from{" "}
              <span lang="sq">{alternative.pointName}</span>, {alternative.seatsLeft} seats left.
            </>
          ) : (
            "No local report yet of another furgon on this route today."
          )}
        </p>
      )}

      <ReportedBy
        role={departure.role}
        reportedAt={departure.createdAt}
        expires={`expires at departure, ${tiraneClock(departure.departsAt)}`}
        now={now}
        demo={departure.isDemo}
      />

      {!cancelled && !full && (
        <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2">
          <div className="flex items-center rounded-xl border border-input">
            <button
              type="button"
              aria-label="One seat fewer"
              disabled={seats <= 1}
              onClick={() => setWanted(seats - 1)}
              className="flex size-14 items-center justify-center rounded-l-xl hover:bg-accent disabled:opacity-40"
            >
              <Minus className="size-5" aria-hidden="true" />
            </button>
            <span className="w-8 text-center text-xl font-bold tabular-nums" aria-live="polite">
              {seats}
            </span>
            <button
              type="button"
              aria-label="One seat more"
              disabled={seats >= Math.min(6, departure.seatsLeft)}
              onClick={() => setWanted(seats + 1)}
              className="flex size-14 items-center justify-center rounded-r-xl hover:bg-accent disabled:opacity-40"
            >
              <Plus className="size-5" aria-hidden="true" />
            </button>
          </div>
          <Button
            type="button"
            size="xl"
            disabled={mutation.isPending}
            aria-label={`Reserve ${seatsWord(seats)}, ${route}`}
            onClick={() => {
              setProblem(null);
              mutation.mutate({ data: { departureId: departure.id, seats, lang } });
            }}
            className="hover:bg-primary-deep"
          >
            {mutation.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
            Reserve {seatsWord(seats)}
          </Button>
        </div>
      )}
      {problem && (
        <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-base font-semibold text-destructive">
          {problem}
        </p>
      )}
    </li>
  );
}
