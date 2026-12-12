import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Clock, Loader2, MapPin, XCircle } from "lucide-react";
import { useState, type ReactNode } from "react";

import { ConfirmDialog } from "@/components/mikpritesi/confirm-dialog";
import { Button } from "@/components/ui/button";
import { tiraneClock } from "@/lib/ladder";
import { formatLek, type TouristLang } from "@/lib/pickup";
import {
  nextOnRoute,
  ROLE_LABELS,
  seatsWord,
  ticketPhraseEn,
  ticketPhraseSq,
  ticketState,
  timingLabel,
  townName,
  type SotData,
  type TicketState,
} from "@/lib/sot";
import { cancelSeat } from "@/lib/sot.functions";
import { cn } from "@/lib/utils";

import { DepartureCard } from "./departure-card";
import { DemoLocation } from "./report-cards";

const STATES: Record<TicketState, { title: string; text: string; tone: "good" | "wait" | "bad" }> = {
  pending: {
    title: "Seat held, waiting for the driver",
    text: "Your seat is held and nobody else can take it. The driver still has to accept.",
    tone: "wait",
  },
  confirmed: {
    title: "Confirmed by the driver",
    text: "The driver accepted your reservation. Be at the departure point a little early.",
    tone: "good",
  },
  declined: {
    title: "The driver can't take you",
    text: "The driver declined this reservation. You don't have a seat on this furgon.",
    tone: "bad",
  },
  you_cancelled: {
    title: "You cancelled this reservation",
    text: "Your seat was given back.",
    tone: "bad",
  },
  departure_cancelled: {
    title: "This departure was cancelled",
    text: "The driver cancelled this furgon. It is not leaving, so don't wait for it.",
    tone: "bad",
  },
  departed: {
    title: "This furgon has left",
    text: "The departure time has passed.",
    tone: "wait",
  },
};

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 py-3">
      <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-lg font-semibold">{children}</dd>
    </div>
  );
}

/** The tourist's ticket: one honest status, where and when, and the sentence to show the driver. */
export function TicketScreen({
  ticketId,
  data,
  now,
  lang,
  onTicket,
}: {
  ticketId: string;
  data: SotData;
  now: number;
  lang: TouristLang;
  onTicket: (reservationId: string) => void;
}) {
  const queryClient = useQueryClient();
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const cancel = useServerFn(cancelSeat);
  const mutation = useMutation({
    mutationFn: cancel,
    onSuccess: async (result) => {
      if (!result.ok) setProblem(result.message);
      await queryClient.invalidateQueries({ queryKey: ["sot"] });
    },
    onError: () => setProblem("The reservation could not be cancelled. Please try again."),
  });

  const reservation = data.reservations.find((item) => item.id === ticketId);
  const departure = reservation
    ? data.departures.find((item) => item.id === reservation.departureId)
    : undefined;
  if (!reservation || !departure) {
    return (
      <div className="rounded-2xl border border-dashed border-stone bg-card p-5">
        <h1 className="text-2xl font-semibold">This ticket no longer exists</h1>
        <p className="mt-2 text-lg text-muted-foreground">
          The departure is long past, or the demo was reset.
        </p>
      </div>
    );
  }

  const state = ticketState(reservation, departure, now);
  const info = STATES[state];
  const live = state === "pending" || state === "confirmed";
  const next =
    state === "departure_cancelled" || state === "declined"
      ? nextOnRoute(data.departures, departure, reservation.seats, now)
      : null;
  const Icon = info.tone === "good" ? CheckCircle2 : info.tone === "wait" ? Clock : XCircle;

  return (
    <div className="space-y-5">
      <section
        role="status"
        className={cn(
          "grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-2xl border-2 p-4",
          info.tone === "good" && "border-primary bg-accent",
          info.tone === "wait" && "border-stone bg-secondary",
          info.tone === "bad" && "border-destructive bg-destructive/10",
        )}
      >
        <Icon
          className={cn("size-8", info.tone === "bad" ? "text-destructive" : "text-primary")}
          aria-hidden="true"
        />
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-semibold">{info.title}</h1>
          <p className="mt-1 text-lg">{info.text}</p>
        </div>
      </section>

      <section aria-label="Your ticket" className="rounded-2xl border border-border bg-card p-4 shadow-card">
        <h2 className={cn("text-2xl font-semibold", !live && "line-through decoration-2")}>
          {townName(departure.from)} → {townName(departure.to)}
        </h2>
        <dl className="mt-2 divide-y divide-border">
          <Row label="Time">{timingLabel(departure.timing, departure.departsAt)}</Row>
          <Row label="Where">
            <span className="flex flex-wrap items-center gap-2">
              <MapPin className="size-5 shrink-0 text-primary" aria-hidden="true" />
              <span lang="sq">{departure.pointName}</span>
              <DemoLocation />
            </span>
            <span className="block text-sm font-normal text-muted-foreground">
              {townName(departure.from)}; the pin is on the map of the town
            </span>
          </Row>
          <Row label="Seats">{seatsWord(reservation.seats)}</Row>
          <Row label="Fare">
            {formatLek(departure.fareLek * reservation.seats)}
            <span className="block text-sm font-normal text-muted-foreground">
              {formatLek(departure.fareLek)} per seat, paid to the driver in cash
            </span>
          </Row>
          <Row label="Reported by">{ROLE_LABELS[departure.role].en}</Row>
        </dl>
      </section>

      {live && (
        <section className="space-y-2 rounded-2xl border-2 border-primary bg-card p-4 shadow-card">
          <h2 className="text-lg font-semibold">Show this to the driver</h2>
          <p lang="sq" className="font-display text-2xl leading-snug">
            {ticketPhraseSq(reservation.seats, departure.to, departure.departsAt)}
          </p>
          <p className="text-base text-muted-foreground">
            {ticketPhraseEn(reservation.seats, departure.to, departure.departsAt)}
          </p>
        </section>
      )}

      {(state === "departure_cancelled" || state === "declined") && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Next furgon on this route</h2>
          {next ? (
            <ul>
              <DepartureCard departure={next} lang={lang} now={now} fresh={false} onReserved={onTicket} />
            </ul>
          ) : (
            <p className="rounded-2xl border border-dashed border-stone bg-card p-4 text-lg">
              No local report yet of another furgon from {townName(departure.from)} to{" "}
              {townName(departure.to)} today. We won't guess one.
            </p>
          )}
        </section>
      )}

      {live && (
        <>
          <Button
            type="button"
            variant="outline"
            size="xl"
            className="w-full"
            disabled={mutation.isPending}
            onClick={() => setAsking(true)}
          >
            {mutation.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
            Cancel my reservation
          </Button>
          <ConfirmDialog
            open={asking}
            onOpenChange={setAsking}
            title="Cancel your reservation?"
            description={`Your ${seatsWord(reservation.seats)} on the ${tiraneClock(departure.departsAt)} furgon will be given back.`}
            confirmLabel="Yes, cancel"
            cancelLabel="Keep my seat"
            onConfirm={() => {
              setProblem(null);
              mutation.mutate({ data: { id: reservation.id } });
            }}
          />
        </>
      )}
      {problem && (
        <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-base font-semibold text-destructive">
          {problem}
        </p>
      )}
    </div>
  );
}
