import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, HeartHandshake, Loader2 } from "lucide-react";
import { useId, useState } from "react";

import type { ReporterProfile } from "@/hooks/use-reporter-profile";
import { townName } from "@/lib/sot";
import { offerHelp } from "@/lib/sot.functions";
import { cn } from "@/lib/utils";

const OFFERS = [
  { key: "car", label: "Kam makinë" },
  { key: "offroad", label: "Kam 4x4" },
  { key: "firstAid", label: "Di ndihmë të parë" },
] as const;
type OfferKey = (typeof OFFERS)[number]["key"];

/** A local marks how they can help in an emergency; tourists see it on the SOS screen, also offline. */
export function HelpForm({ profile }: { profile: ReporterProfile }) {
  const id = useId();
  const queryClient = useQueryClient();
  const [offers, setOffers] = useState<Record<OfferKey, boolean>>({
    car: false,
    offroad: false,
    firstAid: false,
  });
  const [signalPlace, setSignalPlace] = useState("");
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const send = useServerFn(offerHelp);
  const mutation = useMutation({
    mutationFn: () =>
      send({ data: { town: profile.town, role: profile.role, ...offers, signalPlace } }),
    onSuccess: async (result) => {
      if (!result.ok) {
        setNote({ ok: false, text: result.message });
        return;
      }
      setNote({ ok: true, text: "U ruajt. Turistët e shohin te faqja SOS për 24 orë." });
      setOffers({ car: false, offroad: false, firstAid: false });
      setSignalPlace("");
      await queryClient.invalidateQueries({ queryKey: ["sot"] });
    },
    onError: () => setNote({ ok: false, text: "Nuk u ruajt. Provoni përsëri." }),
  });
  const nothing = !offers.car && !offers.offroad && !offers.firstAid && signalPlace.trim().length < 3;

  return (
    <section aria-labelledby={`${id}-help`} className="space-y-3 rounded-2xl border-2 border-destructive/50 bg-card p-4 shadow-card">
      <h2 id={`${id}-help`} className="flex items-center gap-2 text-2xl font-semibold">
        <HeartHandshake className="size-7 text-destructive" aria-hidden="true" />
        Ndihmë në emergjencë
      </h2>
      <p className="text-lg text-muted-foreground">
        Shënoni si mund të ndihmoni sot në {townName(profile.town, "sq")}. Shfaqet vetëm roli juaj,
        pa emër dhe pa numër telefoni.
      </p>
      <div role="group" aria-label="Si mund të ndihmoni" className="grid gap-2">
        {OFFERS.map((offer) => (
          <button
            key={offer.key}
            type="button"
            aria-pressed={offers[offer.key]}
            onClick={() => setOffers({ ...offers, [offer.key]: !offers[offer.key] })}
            className={cn(
              "min-h-14 rounded-xl border-2 px-4 text-left text-lg font-semibold focus-visible:outline-2 focus-visible:outline-ring",
              offers[offer.key]
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background hover:border-stone",
            )}
          >
            {offers[offer.key] ? "✓ " : ""}
            {offer.label}
          </button>
        ))}
      </div>
      <label htmlFor={`${id}-signal`} className="block text-base font-semibold">
        Ku kap sinjali i telefonit? (nëse e dini)
      </label>
      <input
        id={`${id}-signal`}
        value={signalPlace}
        maxLength={120}
        placeholder="P.sh.: te kisha në qendër"
        onChange={(event) => setSignalPlace(event.target.value)}
        className="h-14 w-full rounded-xl border-2 border-input bg-background px-3 text-lg focus-visible:outline-2 focus-visible:outline-ring"
      />
      <button
        type="button"
        disabled={nothing || mutation.isPending}
        onClick={() => mutation.mutate()}
        className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-lg font-semibold text-primary-foreground hover:bg-primary-deep focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60"
      >
        {mutation.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
        Ruaje për 24 orë
      </button>
      {note && (
        <p
          role={note.ok ? "status" : "alert"}
          className={cn(
            "flex items-center gap-2 rounded-xl p-3 text-lg font-semibold",
            note.ok ? "bg-accent text-accent-foreground" : "bg-destructive/10 text-destructive",
          )}
        >
          {note.ok && <CheckCircle2 className="size-6 shrink-0" aria-hidden="true" />}
          {note.text}
        </p>
      )}
    </section>
  );
}
