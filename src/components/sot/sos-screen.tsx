import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  CarFront,
  Copy,
  Cross,
  MessageSquareText,
  Signal,
  Siren,
  WifiOff,
} from "lucide-react";
import { useEffect, useState } from "react";

import { DemoBadge } from "@/components/mikpritesi/brand";
import { useNow } from "@/hooks/use-now";
import { tiraneClock } from "@/lib/ladder";
import {
  CLINICS,
  driveTime,
  INJURIES,
  PEOPLE_CHOICES,
  PLACES,
  readSosSnapshot,
  saveSosSnapshot,
  smsLink,
  sosMessage,
  sosReports,
  type Clinic,
  type InjuryKey,
  type PlaceKey,
  type SosSnapshot,
} from "@/lib/sos";
import { ageLabel, ROLE_LABELS, townSchema, TOWNS, type TownSlug } from "@/lib/sot";
import { sotQuery } from "@/lib/sot-queries";
import { cn } from "@/lib/utils";

const chip =
  "min-h-12 rounded-xl border-2 px-3 text-base font-semibold focus-visible:outline-2 focus-visible:outline-ring";

function Choices<Key extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: Key;
  options: readonly { key: Key; label: string }[];
  onChange: (key: Key) => void;
}) {
  return (
    <div role="group" aria-label={label} className="space-y-1">
      <p className="text-base font-semibold">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.key}
            type="button"
            aria-pressed={value === option.key}
            onClick={() => onChange(option.key)}
            className={cn(
              chip,
              value === option.key
                ? "border-destructive bg-destructive text-destructive-foreground"
                : "border-border bg-card hover:border-stone",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ClinicRow({ title, clinic }: { title: string; clinic: Clinic }) {
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
      <Cross className="mt-1 size-6 text-destructive" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{title}</p>
        <p className="text-xl font-semibold">{clinic.name}</p>
        <p className="text-lg">
          About {clinic.km} km by road · about {driveTime(clinic.minutes)} by car
        </p>
      </div>
    </li>
  );
}

/** The SOS screen. It needs no network: facts are built in, local reports come from the saved copy. */
export function SosScreen({ town, onTown }: { town: TownSlug; onTown: (town: TownSlug) => void }) {
  const now = useNow(30_000);
  const [injury, setInjury] = useState<InjuryKey>("fall");
  const [place, setPlace] = useState<PlaceKey>("here");
  const [people, setPeople] = useState<number>(1);
  const [copied, setCopied] = useState<string | null>(null);
  const [saved, setSaved] = useState<SosSnapshot | null>(null);
  const [online, setOnline] = useState(true);

  // Fresh reports when there is a connection; they replace the saved copy.
  const live = useQuery({ ...sotQuery, retry: false });
  useEffect(() => {
    if (live.data) saveSosSnapshot(live.data);
    setSaved(readSosSnapshot());
  }, [live.data]);
  useEffect(() => {
    const update = () => setOnline(window.navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  const clinics = CLINICS[town];
  const message = sosMessage({ injury, place, people, town });
  const local = saved && now !== null ? sosReports(saved.reports, town, now) : null;

  async function copy() {
    try {
      await window.navigator.clipboard.writeText(message.sq);
      setCopied("Copied. Paste it into an SMS or a chat.");
    } catch {
      setCopied("Copying is blocked here. Use the SMS button or show the screen.");
    }
  }

  return (
    <div className="space-y-5">
      <Link
        to="/"
        className="inline-flex min-h-12 items-center gap-2 text-base font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
      >
        <ArrowLeft className="size-5" aria-hidden="true" />
        Back
      </Link>
      <div className="rounded-2xl border-2 border-destructive bg-destructive/10 p-4">
        <h1 className="flex items-center gap-2 text-3xl font-semibold text-destructive">
          <Siren className="size-8" aria-hidden="true" />
          SOS
        </h1>
        <p className="mt-2 text-xl font-semibold">
          112 may not connect here; show this message to a local.
        </p>
        <p className="mt-1 text-lg">
          In the mountains there is often no phone signal. Try 112 anyway, and at the same time
          hand your phone with the Albanian message below to the nearest person.
        </p>
      </div>

      {!online && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-demo p-3 text-lg font-semibold text-demo-foreground">
          <WifiOff className="size-6 shrink-0" aria-hidden="true" />
          You are offline. This page still works; local reports are the saved copy.
        </p>
      )}

      <label className="block text-base font-semibold">
        Where are you?
        <select
          value={town}
          onChange={(event) => {
            const next = townSchema.safeParse(event.target.value);
            if (next.success) onTown(next.data);
          }}
          className="mt-1 h-14 w-full rounded-xl border-2 border-input bg-background px-3 text-lg font-medium"
        >
          {TOWNS.map((item) => (
            <option key={item.slug} value={item.slug}>
              {item.name}
            </option>
          ))}
        </select>
      </label>

      <section aria-labelledby="sos-message" className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-card">
        <h2 id="sos-message" className="text-2xl font-semibold">
          Message to show a local
        </h2>
        <Choices
          label="What happened?"
          value={injury}
          options={INJURIES.map((item) => ({ key: item.key, label: item.label }))}
          onChange={setInjury}
        />
        <Choices
          label="Where?"
          value={place}
          options={PLACES.map((item) => ({ key: item.key, label: item.label }))}
          onChange={setPlace}
        />
        <Choices
          label="How many people are you?"
          value={people}
          options={PEOPLE_CHOICES.map((count) => ({ key: count, label: count === 4 ? "4+" : String(count) }))}
          onChange={setPeople}
        />
        <p
          lang="sq"
          aria-live="polite"
          data-sos-message
          className="rounded-xl border-2 border-destructive bg-background p-4 font-display text-3xl leading-snug font-semibold"
        >
          {message.sq}
        </p>
        <p className="text-lg text-muted-foreground">
          <span className="font-semibold text-foreground">It means: </span>
          {message.en}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <a
            href={smsLink(message.sq)}
            className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl bg-destructive px-3 text-lg font-semibold text-destructive-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <MessageSquareText className="size-5" aria-hidden="true" />
            Send as SMS
          </a>
          <button
            type="button"
            onClick={() => void copy()}
            className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl border-2 border-destructive px-3 text-lg font-semibold text-destructive focus-visible:outline-2 focus-visible:outline-ring"
          >
            <Copy className="size-5" aria-hidden="true" />
            Copy
          </button>
        </div>
        {copied && (
          <p role="status" className="text-base font-semibold">
            {copied}
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          An SMS needs no internet and can go through on a weak signal. It is written here and sent
          by your phone's own SMS app.
        </p>
      </section>

      <section aria-labelledby="sos-clinic" className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-card">
        <h2 id="sos-clinic" className="flex flex-wrap items-center gap-2 text-2xl font-semibold">
          Nearest medical help <DemoBadge />
        </h2>
        <ul className="space-y-3">
          <ClinicRow title="Nearest clinic or doctor" clinic={clinics.nearest} />
          {clinics.hospital && <ClinicRow title="Nearest hospital" clinic={clinics.hospital} />}
        </ul>
        <p className="text-sm text-muted-foreground">
          Demo locations: the places and distances are approximate examples, not checked addresses.
        </p>
      </section>

      <section aria-labelledby="sos-locals" className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-card">
        <h2 id="sos-locals" className="text-2xl font-semibold">
          Locals who can help
        </h2>
        {local && local.helpers.length > 0 ? (
          <>
            <p className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 text-xl font-semibold">
              <CarFront className="size-6 text-primary" aria-hidden="true" />
              <span>
                {local.withCar} with a car · {local.withOffroad} with a 4x4 · {local.withFirstAid}{" "}
                with first-aid skills
              </span>
            </p>
            <ul className="space-y-1 text-lg">
              {local.helpers.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{ROLE_LABELS[item.role].en}:</span>
                  {[
                    item.helpOffroad ? "4x4" : item.helpCar ? "car" : null,
                    item.helpFirstAid ? "first aid" : null,
                  ]
                    .filter((part) => part !== null)
                    .join(", ")}
                  <span className="text-sm text-muted-foreground">
                    · marked {ageLabel(item.createdAt, now ?? Date.parse(item.createdAt))}
                  </span>
                  {item.isDemo && <DemoBadge />}
                </li>
              ))}
            </ul>
            <p className="text-sm text-muted-foreground">
              Roles only: this demo holds no names or phone numbers. Ask at the nearest guesthouse
              or café; people in the village know who has a car.
            </p>
          </>
        ) : (
          <p className="text-lg text-muted-foreground">
            No local report yet of someone here with a car or first-aid skills. Go to the nearest
            guesthouse and show the message.
          </p>
        )}
        <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 border-t border-border pt-3">
          <Signal className="mt-1 size-6 text-primary" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">Nearest spot with phone signal</p>
            {local?.signal ? (
              <>
                <p className="text-xl font-semibold">{local.signal.place}</p>
                <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  {ROLE_LABELS[local.signal.role].en} reported{" "}
                  {ageLabel(local.signal.createdAt, now ?? Date.parse(local.signal.createdAt))}
                  {local.signal.isDemo && <DemoBadge />}
                </p>
              </>
            ) : (
              <p className="text-lg text-muted-foreground">No local report yet of a spot with signal.</p>
            )}
          </div>
        </div>
      </section>

      <p data-sos-updated className="text-base text-muted-foreground">
        {saved
          ? `Local reports last updated at ${tiraneClock(new Date(saved.savedAt).toISOString())} (Albanian time), ${ageLabel(new Date(saved.savedAt).toISOString(), now ?? saved.savedAt)}.`
          : "No local reports are saved on this phone yet; open the app once with a connection."}{" "}
        Clinic distances and the message are built into the page.
      </p>
    </div>
  );
}
