import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { useId, useState } from "react";

import { HostView } from "@/components/mikpritesi/host-view";
import { VoiceNote } from "@/components/mikpritesi/voice-note";
import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/use-now";
import { useReporterProfile } from "@/hooks/use-reporter-profile";
import { appendTranscript, type Guesthouse } from "@/lib/pickup";
import { inboxQuery } from "@/lib/pickup-queries";
import {
  handledThisWeek,
  MINUTES_SAVED,
  ROLE_LABELS,
  roleSchema,
  TOWNS,
  townSchema,
  type SotData,
} from "@/lib/sot";
import { KIND_LABELS_SQ, type PublishInput, type ReportForm } from "@/lib/sot-draft";
import { extractLocalReport, publishLocalReport } from "@/lib/sot.functions";
import { cn } from "@/lib/utils";

import { DraftForm } from "./draft-form";
import { HelpForm } from "./help-form";
import { DepartureList, OpenQuestions, ReservationInbox } from "./reporter-lists";

const SAMPLE = "Nisem për Berat në 10:30 nga Sheshi Shqiponja, kam 6 vende, 600 lekë";
const tabClass =
  "min-h-12 flex-1 rounded-full px-3 text-base font-semibold focus-visible:outline-2 focus-visible:outline-ring";

/** The reporter's side, in Albanian: say it or type it, check the card, publish. */
export function ReporterView({ data, guesthouses }: { data: SotData; guesthouses: Guesthouse[] }) {
  const id = useId();
  const queryClient = useQueryClient();
  const now = useNow(20_000) ?? data.fetchedAt;
  const [tab, setTab] = useState<"reports" | "host">("reports");
  const [profile, setProfile] = useReporterProfile();
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<{ form: ReportForm; source: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [published, setPublished] = useState<string | null>(null);

  const { data: inbox } = useQuery(inboxQuery);
  const handled = handledThisWeek(
    data,
    (inbox ?? []).filter((item) => item.status === "confirmed").map((item) => item.createdAt),
    now,
  );

  const extract = useServerFn(extractLocalReport);
  const reading = useMutation({
    mutationFn: extract,
    onSuccess: (result) => {
      if (result.ok) {
        setDraft({ form: result.form, source: result.source });
        setProblem(null);
      } else {
        setProblem(result.message);
      }
    },
    onError: () => setProblem("Mesazhi nuk u lexua. Provoni përsëri."),
  });
  const publish = useServerFn(publishLocalReport);
  const publishing = useMutation({
    mutationFn: (input: PublishInput) => publish({ data: input }),
    onSuccess: async (result, input) => {
      if (!result.ok) {
        setProblem(result.message);
        return;
      }
      setPublished(`U publikua: ${KIND_LABELS_SQ[input.form.kind]}. Turistët e shohin tani.`);
      setDraft(null);
      setText("");
      setProblem(null);
      await queryClient.invalidateQueries({ queryKey: ["sot"] });
    },
    onError: () => setProblem("Raporti nuk u publikua. Provoni përsëri."),
  });

  function read(message: string) {
    if (message.trim().length < 3) {
      setProblem("Shkruani ose thoni mesazhin fillimisht.");
      return;
    }
    setProblem(null);
    setPublished(null);
    reading.mutate({ data: { text: message.trim(), town: profile.town } });
  }

  return (
    <div lang="sq" className="space-y-6">
      <div role="group" aria-label="Pamja" className="flex gap-1 rounded-full bg-secondary p-1">
        <button
          type="button"
          aria-pressed={tab === "reports"}
          onClick={() => setTab("reports")}
          className={cn(tabClass, tab === "reports" ? "bg-primary text-primary-foreground" : "hover:bg-accent")}
        >
          Raporto
        </button>
        <button
          type="button"
          aria-pressed={tab === "host"}
          onClick={() => setTab("host")}
          className={cn(tabClass, tab === "host" ? "bg-primary text-primary-foreground" : "hover:bg-accent")}
        >
          Bujtina në Theth
        </button>
      </div>

      {tab === "host" ? (
        <HostView guesthouses={guesthouses} />
      ) : (
        <>
          <div>
            <h1 className="text-3xl font-semibold">Raporto tani</h1>
            <p className="mt-1 text-lg text-muted-foreground">
              Thuaje me zë ose shkruaje. Turistët e shohin menjëherë.
            </p>
          </div>

          <ReservationInbox data={data} now={now} />

          <section aria-labelledby={`${id}-new`} className="space-y-3">
            <h2 id={`${id}-new`} className="text-2xl font-semibold">
              Raport i ri
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-base font-semibold">
                Unë jam
                <select
                  value={profile.role}
                  onChange={(event) => {
                    const role = roleSchema.safeParse(event.target.value);
                    if (role.success) setProfile({ ...profile, role: role.data });
                  }}
                  className="mt-1 h-14 w-full rounded-xl border-2 border-input bg-background px-3 text-lg font-medium"
                >
                  {roleSchema.options.map((role) => (
                    <option key={role} value={role}>
                      {ROLE_LABELS[role].sq}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-base font-semibold">
                Qyteti im
                <select
                  value={profile.town}
                  onChange={(event) => {
                    const town = townSchema.safeParse(event.target.value);
                    if (town.success) setProfile({ ...profile, town: town.data });
                  }}
                  className="mt-1 h-14 w-full rounded-xl border-2 border-input bg-background px-3 text-lg font-medium"
                >
                  {TOWNS.map((town) => (
                    <option key={town.slug} value={town.slug}>
                      {town.sq}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {draft ? (
              <>
                <p className="rounded-xl bg-secondary p-3 text-base">
                  <span className="font-semibold">Mesazhi juaj: </span>
                  {draft.source}
                </p>
                <DraftForm
                  form={draft.form}
                  busy={publishing.isPending}
                  problem={problem}
                  onChange={(form) => setDraft({ ...draft, form })}
                  onPublish={() =>
                    publishing.mutate({ form: draft.form, role: profile.role, source: draft.source })
                  }
                  onDiscard={() => {
                    setDraft(null);
                    setProblem(null);
                  }}
                />
              </>
            ) : (
              <div className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-card">
                <label htmlFor={id} className="block text-base font-semibold">
                  Mesazhi
                </label>
                <textarea
                  id={id}
                  value={text}
                  maxLength={600}
                  rows={3}
                  placeholder={`P.sh.: ${SAMPLE}`}
                  onChange={(event) => setText(event.target.value)}
                  className="w-full rounded-xl border-2 border-input bg-background p-3 text-lg focus-visible:outline-2 focus-visible:outline-ring"
                />
                <VoiceNote
                  context="report"
                  sample={SAMPLE}
                  disabled={reading.isPending}
                  onTranscript={(words) => {
                    const message = appendTranscript(text, words);
                    setText(message);
                    read(message);
                  }}
                  onSample={(words) => setText(words)}
                />
                <Button
                  type="button"
                  size="xl"
                  className="h-16 w-full text-xl hover:bg-primary-deep"
                  disabled={reading.isPending}
                  onClick={() => read(text)}
                >
                  {reading.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
                  {reading.isPending ? "Duke e lexuar mesazhin…" : "Vazhdo"}
                </Button>
                {problem && (
                  <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-lg font-semibold text-destructive">
                    {problem}
                  </p>
                )}
                <p className="text-sm text-muted-foreground">
                  Nisje furgoni, gjendja e rrugës, një çmim ose një rekomandim. Asgjë nuk publikohet
                  pa e kontrolluar ju.
                </p>
              </div>
            )}
            {published && (
              <p role="status" className="flex items-center gap-2 rounded-xl bg-accent p-3 text-lg font-semibold text-accent-foreground">
                <CheckCircle2 className="size-6 shrink-0" aria-hidden="true" />
                {published}
              </p>
            )}
          </section>

          <OpenQuestions data={data} role={profile.role} now={now} />

          <HelpForm profile={profile} />

          <section aria-labelledby={`${id}-saved`} className="space-y-1 rounded-2xl border-2 border-gold bg-card p-4 shadow-card">
            <h2 id={`${id}-saved`} className="text-xl font-semibold">
              Kohë e kursyer këtë javë: rreth {handled.minutes} minuta
            </h2>
            <p className="text-base">
              {handled.reservations} rezervime të pranuara · {handled.questions} pyetje me përgjigje ·{" "}
              {handled.pickups} marrje mysafirësh të konfirmuara
            </p>
            <p className="text-sm text-muted-foreground">
              Vlerësim: {MINUTES_SAVED.reservation} minuta për rezervim, {MINUTES_SAVED.question} për
              pyetje dhe {MINUTES_SAVED.pickup} për marrje, në vend të telefonatave.
            </p>
          </section>
          <DepartureList data={data} now={now} />
        </>
      )}
    </div>
  );
}
