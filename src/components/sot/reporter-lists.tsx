import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2, X } from "lucide-react";
import { useId, useState } from "react";

import { DemoBadge } from "@/components/mikpritesi/brand";
import { ConfirmDialog } from "@/components/mikpritesi/confirm-dialog";
import { VoiceNote } from "@/components/mikpritesi/voice-note";
import { Button } from "@/components/ui/button";
import { ARRIVAL_CLASS, useArrivals } from "@/hooks/use-arrivals";
import { tiraneClock } from "@/lib/ladder";
import { appendTranscript, formatLek, touristLang } from "@/lib/pickup";
import {
  ageLabel,
  seatsWord,
  timingLabel,
  townName,
  upcoming,
  type Departure,
  type Question,
  type ReporterRole,
  type Reservation,
  type SotData,
  type SotResult,
} from "@/lib/sot";
import { answerLocalQuestion, cancelFurgon, decideSeat } from "@/lib/sot.functions";
import { cn } from "@/lib/utils";

const FAILED = "Nuk u ruajt. Provoni përsëri.";

function routeSq(departure: Departure): string {
  return `${townName(departure.from, "sq")} → ${townName(departure.to, "sq")}`;
}

function ReservationCard({
  reservation,
  departure,
  fresh,
}: {
  reservation: Reservation;
  departure: Departure;
  fresh: boolean;
}) {
  const queryClient = useQueryClient();
  const [problem, setProblem] = useState<string | null>(null);
  const decide = useServerFn(decideSeat);
  const mutation = useMutation({
    mutationFn: decide,
    onSuccess: async (result: SotResult) => {
      setProblem(result.ok ? null : result.message);
      await queryClient.invalidateQueries({ queryKey: ["sot"] });
    },
    onError: () => setProblem(FAILED),
  });
  return (
    <li
      className={cn(
        "space-y-3 rounded-2xl border-2 border-primary bg-card p-4 shadow-card",
        fresh && ARRIVAL_CLASS,
      )}
    >
      <div>
        <p className="text-2xl leading-tight font-semibold">
          {seatsWord(reservation.seats, "sq")} · {routeSq(departure)}
        </p>
        <p className="mt-1 text-lg">
          Nisja {tiraneClock(departure.departsAt)} · Turisti flet{" "}
          {touristLang(reservation.touristLang).sq}
        </p>
        <p className="text-base text-muted-foreground">
          Vendi mbahet për të. Kërkoi në orën {tiraneClock(reservation.createdAt)}.
        </p>
      </div>
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-2">
        <Button
          type="button"
          size="xl"
          className="h-16 text-xl hover:bg-primary-deep"
          disabled={mutation.isPending}
          onClick={() => mutation.mutate({ data: { id: reservation.id, action: "accept" } })}
        >
          {mutation.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Check aria-hidden="true" />}
          Prano
        </Button>
        <Button
          type="button"
          variant="outline"
          size="xl"
          className="h-16 text-lg"
          disabled={mutation.isPending}
          onClick={() => mutation.mutate({ data: { id: reservation.id, action: "decline" } })}
        >
          <X aria-hidden="true" />
          Refuzo
        </Button>
      </div>
      {problem && (
        <p role="alert" className="text-base font-semibold text-destructive">
          {problem}
        </p>
      )}
    </li>
  );
}

/** Waiting reservations first: one tap accepts. */
export function ReservationInbox({ data, now }: { data: SotData; now: number }) {
  const live = new Map(upcoming(data.departures, now).map((item) => [item.id, item]));
  const waiting = data.reservations.filter(
    (item) => item.status === "pending" && live.get(item.departureId)?.status === "active",
  );
  const fresh = useArrivals(waiting.map((item) => item.id));
  return (
    <section aria-labelledby="new-reservations" className="space-y-3">
      <h2 id="new-reservations" className="text-2xl font-semibold">
        Rezervime të reja ({waiting.length})
      </h2>
      {waiting.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-stone bg-card p-4 text-lg text-muted-foreground">
          Asnjë rezervim në pritje. Kur një turist të rezervojë vend, shfaqet këtu.
        </p>
      ) : (
        <ul className="space-y-3">
          {waiting.map((item) => {
            const departure = live.get(item.departureId);
            return departure ? (
              <ReservationCard key={item.id} reservation={item} departure={departure} fresh={fresh.has(item.id)} />
            ) : null;
          })}
        </ul>
      )}
    </section>
  );
}

function DepartureRow({
  departure,
  reservations,
  now,
  fresh,
}: {
  departure: Departure;
  reservations: readonly Reservation[];
  now: number;
  fresh: boolean;
}) {
  const queryClient = useQueryClient();
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const cancel = useServerFn(cancelFurgon);
  const mutation = useMutation({
    mutationFn: cancel,
    onSuccess: async (result: SotResult) => {
      setProblem(result.ok ? null : result.message);
      await queryClient.invalidateQueries({ queryKey: ["sot"] });
    },
    onError: () => setProblem(FAILED),
  });
  const accepted = reservations
    .filter((item) => item.departureId === departure.id && item.status === "accepted")
    .reduce((sum, item) => sum + item.seats, 0);
  const cancelled = departure.status === "cancelled";
  return (
    <li
      className={cn(
        "space-y-2 rounded-2xl border bg-card p-4 shadow-card",
        cancelled ? "border-destructive/60" : "border-border",
        fresh && ARRIVAL_CLASS,
      )}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h3 className="text-xl leading-tight font-semibold">{routeSq(departure)}</h3>
          <p className="text-lg">{timingLabel(departure.timing, departure.departsAt, "sq")}</p>
        </div>
        <p className="shrink-0 text-lg font-bold tabular-nums">{formatLek(departure.fareLek)}</p>
      </div>
      <p className="text-base">
        Nga: {departure.pointName} · Vende të lira:{" "}
        <span className="font-bold">
          {departure.seatsLeft} nga {departure.seatsTotal}
        </span>
        {accepted > 0 && <> · Të pranuara: {seatsWord(accepted, "sq")}</>}
      </p>
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        Raportuar {ageLabel(departure.createdAt, now, "sq")}
        {departure.isDemo && <DemoBadge lang="sq" />}
      </p>
      {cancelled ? (
        <p className="text-lg font-bold text-destructive">E anuluar. Turistët e shohin.</p>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="h-12 w-full rounded-xl border-destructive/60 text-base text-destructive hover:bg-destructive/10 hover:text-destructive"
          disabled={mutation.isPending}
          onClick={() => setAsking(true)}
        >
          {mutation.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
          Anulo nisjen
        </Button>
      )}
      {problem && (
        <p role="alert" className="text-base font-semibold text-destructive">
          {problem}
        </p>
      )}
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="Ta anuloni këtë nisje?"
        description={`${routeSq(departure)}, ${tiraneClock(departure.departsAt)}. Turistët që kanë rezervuar e shohin menjëherë që nuk niset.`}
        confirmLabel="Po, anuloje"
        cancelLabel="Jo, mbaje"
        onConfirm={() => mutation.mutate({ data: { id: departure.id } })}
      />
    </li>
  );
}

export function DepartureList({ data, now }: { data: SotData; now: number }) {
  const departures = upcoming(data.departures, now);
  const fresh = useArrivals(departures.map((item) => item.id));
  return (
    <section aria-labelledby="reporter-departures" className="space-y-3">
      <h2 id="reporter-departures" className="text-2xl font-semibold">
        Nisjet e sotme ({departures.length})
      </h2>
      <p className="text-base text-muted-foreground">
        Në demo nuk ka hyrje me llogari, ndaj shihen të gjitha nisjet.
      </p>
      <ul className="space-y-3">
        {departures.map((item) => (
          <DepartureRow key={item.id} departure={item} reservations={data.reservations} now={now} fresh={fresh.has(item.id)} />
        ))}
      </ul>
    </section>
  );
}

function QuestionRow({ question, role, now }: { question: Question; role: ReporterRole; now: number }) {
  const id = useId();
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const answer = useServerFn(answerLocalQuestion);
  const mutation = useMutation({
    mutationFn: answer,
    onSuccess: async (result: SotResult) => {
      setProblem(result.ok ? null : result.message);
      await queryClient.invalidateQueries({ queryKey: ["sot"] });
    },
    onError: () => setProblem(FAILED),
  });
  return (
    <li className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-card">
      <div>
        <p className="text-xl leading-snug font-semibold">{question.questionSq}</p>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          Turisti pyeti në {touristLang(question.touristLang).sq} {ageLabel(question.createdAt, now, "sq")}
          {question.isDemo && <DemoBadge lang="sq" />}
        </p>
      </div>
      <label htmlFor={id} className="sr-only">
        Përgjigjja juaj
      </label>
      <textarea
        id={id}
        value={text}
        maxLength={600}
        rows={2}
        placeholder="Shkruani ose thoni përgjigjen…"
        onChange={(event) => setText(event.target.value)}
        className="w-full rounded-xl border-2 border-input bg-background p-3 text-lg focus-visible:outline-2 focus-visible:outline-ring"
      />
      <VoiceNote
        context="report"
        sample="Po, punon çdo ditë. Niset në orën 9 nga Komani."
        disabled={mutation.isPending}
        onTranscript={(words) => setText((current) => appendTranscript(current, words))}
        onSample={(words) => setText(words)}
      />
      <Button
        type="button"
        size="xl"
        className="w-full hover:bg-primary-deep"
        disabled={mutation.isPending || text.trim().length < 2}
        onClick={() => mutation.mutate({ data: { id: question.id, answerSq: text.trim(), role } })}
      >
        {mutation.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
        Dërgo përgjigjen
      </Button>
      {problem && (
        <p role="alert" className="text-base font-semibold text-destructive">
          {problem}
        </p>
      )}
    </li>
  );
}

export function OpenQuestions({ data, role, now }: { data: SotData; role: ReporterRole; now: number }) {
  const open = data.questions.filter((item) => item.status === "open");
  return (
    <section aria-labelledby="open-questions" className="space-y-3">
      <h2 id="open-questions" className="text-2xl font-semibold">
        Pyetje nga turistët ({open.length})
      </h2>
      {open.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-stone bg-card p-4 text-lg text-muted-foreground">
          Asnjë pyetje pa përgjigje.
        </p>
      ) : (
        <ul className="space-y-3">
          {open.map((item) => (
            <QuestionRow key={item.id} question={item} role={role} now={now} />
          ))}
        </ul>
      )}
    </section>
  );
}
