import { Banknote, MapPin, TriangleAlert } from "lucide-react";
import { useState } from "react";

import { DemoBadge } from "@/components/mikpritesi/brand";
import { formatLek, langAttrs, type TouristLang } from "@/lib/pickup";
import {
  ageLabel,
  expiryLabel,
  HAZARD_LABELS,
  PICK_LABELS,
  priceTitle,
  reportText,
  ROAD_LABELS,
  ROLE_LABELS,
  townName,
  VILLAGE_LABELS,
  type PriceGroup,
  type Report,
  type ReporterRole,
  type RoadStatus,
  type VillageStatus,
} from "@/lib/sot";
import { cn } from "@/lib/utils";

/** Who said it, how long ago, and until when it counts. Every report carries this line. */
export function ReportedBy({
  role,
  reportedAt,
  expires,
  now,
  demo,
}: {
  role: ReporterRole;
  reportedAt: string;
  expires: string;
  now: number;
  demo: boolean;
}) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
      <span className="font-semibold text-foreground">{ROLE_LABELS[role].en}</span>
      <span>reported {ageLabel(reportedAt, now)}</span>
      <span>· {expires}</span>
      {demo && <DemoBadge />}
    </p>
  );
}

export function DemoLocation() {
  return (
    <span className="inline-flex shrink-0 items-center rounded-full border border-demo-foreground/40 px-2 py-0.5 text-[0.65rem] font-bold tracking-wider text-demo-foreground uppercase">
      Demo location
    </span>
  );
}

const ROAD_TONE: Record<RoadStatus, string> = {
  open: "bg-primary text-primary-foreground",
  slow: "bg-demo text-demo-foreground",
  closed: "bg-destructive text-destructive-foreground",
};

/** A translated text; while the translation is on its way the original is shown and says so. */
function Translated({
  report,
  lang,
  part,
  className,
}: {
  report: Report;
  lang: TouristLang;
  part: "note" | "extra";
  className?: string;
}) {
  const words = reportText(report, lang);
  const attrs = words.lang === "sq" ? { lang: "sq", dir: "ltr" } : langAttrs(words.lang);
  return (
    <span {...attrs} className={cn("block", className)}>
      {words[part]}
      {words.pending && lang !== words.lang && part === "note" && (
        <span lang="en" dir="ltr" className="block text-sm font-normal text-muted-foreground">
          Translating into your language…
        </span>
      )}
    </span>
  );
}

export function RoadCard({ report, lang, now }: { report: Report; lang: TouristLang; now: number }) {
  if (report.roadStatus === null) return null;
  return (
    <li className="space-y-2 rounded-2xl border border-border bg-card p-4 shadow-card">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <h3 className="min-w-0 text-xl leading-tight font-semibold">{report.roadName}</h3>
        <span
          className={cn(
            "shrink-0 rounded-full px-3 py-1 text-base font-bold",
            ROAD_TONE[report.roadStatus],
          )}
        >
          {ROAD_LABELS[report.roadStatus].en}
        </span>
      </div>
      <p className="text-lg leading-snug">
        <Translated report={report} lang={lang} part="note" />
      </p>
      <ReportedBy
        role={report.role}
        reportedAt={report.createdAt}
        expires={expiryLabel(report.expiresAt, now)}
        now={now}
        demo={report.isDemo}
      />
    </li>
  );
}

export function PriceCard({ group, now, showTown }: { group: PriceGroup; now: number; showTown: boolean }) {
  return (
    <li className="space-y-1 rounded-2xl border border-border bg-card p-4 shadow-card">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3">
        <h3 className="min-w-0 text-lg leading-tight font-semibold">
          {priceTitle(group)}
          {showTown && group.item !== "furgon" && (
            <span className="font-sans text-base font-normal text-muted-foreground">
              {" "}
              · {townName(group.town)}
            </span>
          )}
        </h3>
        <p className="shrink-0 text-2xl font-bold tabular-nums">{formatLek(group.median)}</p>
      </div>
      <p className="text-base">
        Fair price (median).{" "}
        {group.min === group.max
          ? "All reports agree."
          : `Locals paid ${formatLek(group.min)} to ${formatLek(group.max)}.`}
      </p>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">
          {group.count} {group.count === 1 ? "report" : "reports"}
        </span>
        <span>from {group.roles.map((role) => ROLE_LABELS[role].en.toLowerCase()).join(", ")}</span>
        <span>· latest {ageLabel(group.latest, now)}</span>
        <span>· {expiryLabel(group.expires, now)}</span>
        <DemoBadge />
      </p>
    </li>
  );
}

export function PickCard({ report, lang, now }: { report: Report; lang: TouristLang; now: number }) {
  if (report.pickType === null) return null;
  const label = PICK_LABELS[report.pickType];
  return (
    <li className="space-y-2 rounded-2xl border border-border bg-card p-4 shadow-card">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <h3 className="min-w-0 text-xl leading-tight font-semibold">{report.place}</h3>
        <span className="shrink-0 rounded-full bg-accent px-3 py-1 text-sm font-bold text-accent-foreground">
          <span aria-hidden="true">{label.icon}</span> {label.en}
        </span>
      </div>
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <MapPin className="size-4 shrink-0" aria-hidden="true" />
        {townName(report.town)} <DemoLocation />
      </p>
      <p className="text-lg leading-snug">
        <Translated report={report} lang={lang} part="note" />
      </p>
      <p className="text-base">
        <span className="font-semibold">Best time: </span>
        <Translated report={report} lang={lang} part="extra" className="inline" />
      </p>
      <ReportedBy
        role={report.role}
        reportedAt={report.createdAt}
        expires={expiryLabel(report.expiresAt, now)}
        now={now}
        demo={report.isDemo}
      />
    </li>
  );
}

const VILLAGE_TONE: Record<VillageStatus, string> = {
  quiet: "bg-primary text-primary-foreground",
  busy: "bg-demo text-demo-foreground",
  full: "bg-destructive text-destructive-foreground",
};

/** How the village is tonight, as its hosts see it. */
export function VillageCard({ report, lang, now }: { report: Report; lang: TouristLang; now: number }) {
  if (report.villageStatus === null) return null;
  const beds = report.freeBeds ?? 0;
  return (
    <section
      aria-label={`${townName(report.town)} now`}
      className="space-y-2 rounded-2xl border-2 border-gold bg-card p-4 shadow-card"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <h2 className="min-w-0 text-2xl leading-tight font-semibold">{townName(report.town)} now</h2>
        <span className={cn("shrink-0 rounded-full px-3 py-1 text-base font-bold", VILLAGE_TONE[report.villageStatus])}>
          {VILLAGE_LABELS[report.villageStatus].en}
        </span>
      </div>
      <p className="text-xl font-bold">
        {beds === 0 ? "No free beds tonight" : `${beds} free ${beds === 1 ? "bed" : "beds"} tonight`}
      </p>
      <p className="text-lg leading-snug">
        <Translated report={report} lang={lang} part="note" />
      </p>
      <ReportedBy
        role={report.role}
        reportedAt={report.createdAt}
        expires={expiryLabel(report.expiresAt, now)}
        now={now}
        demo={report.isDemo}
      />
    </section>
  );
}

export function HazardCard({
  report,
  lang,
  now,
  showTown,
}: {
  report: Report;
  lang: TouristLang;
  now: number;
  showTown: boolean;
}) {
  if (report.hazardType === null) return null;
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-2xl border-2 border-destructive bg-destructive/10 p-4">
      <TriangleAlert className="size-7 text-destructive" aria-hidden="true" />
      <div className="min-w-0 space-y-1">
        <h3 className="text-xl leading-tight font-semibold">
          {HAZARD_LABELS[report.hazardType].en}
          {showTown && (
            <span className="font-sans text-base font-normal"> · {townName(report.town)}</span>
          )}
        </h3>
        <p className="flex flex-wrap items-center gap-2 text-base font-medium">
          {report.place} <DemoLocation />
        </p>
        <p className="text-lg leading-snug">
          <Translated report={report} lang={lang} part="note" />
        </p>
        <ReportedBy
          role={report.role}
          reportedAt={report.createdAt}
          expires={expiryLabel(report.expiresAt, now)}
          now={now}
          demo={report.isDemo}
        />
      </div>
    </li>
  );
}

const DAY_CHOICES = [1, 2, 3, 5];

/** How to pay here, and how much cash to carry for the days you stay. */
export function CashCard({ report, now }: { report: Report; now: number }) {
  const [days, setDays] = useState(2);
  const perDay = report.amountLek ?? 0;
  const facts = [
    report.hasAtm ? "There is an ATM" : "No ATM here",
    report.takesCards ? "Cards are accepted" : "Cards are not accepted",
    report.takesEuro ? "Euro and lek are accepted" : "Lek only",
  ];
  return (
    <section aria-label="Cash" className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-card">
      <h2 className="flex items-center gap-2 text-2xl leading-tight font-semibold">
        <Banknote className="size-6 text-primary" aria-hidden="true" />
        Bring cash: ~{formatLek(perDay * days)} for {days} {days === 1 ? "day" : "days"}
      </h2>
      <div role="group" aria-label="Days you stay" className="flex gap-2">
        {DAY_CHOICES.map((choice) => (
          <button
            key={choice}
            type="button"
            aria-pressed={days === choice}
            onClick={() => setDays(choice)}
            className={cn(
              "min-h-12 flex-1 rounded-xl border-2 text-base font-semibold focus-visible:outline-2 focus-visible:outline-ring",
              days === choice ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-stone",
            )}
          >
            {choice} {choice === 1 ? "day" : "days"}
          </button>
        ))}
      </div>
      <ul className="list-disc space-y-1 pl-5 text-lg">
        {facts.map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
        {report.place && (
          <li>
            Last ATM or exchange before the mountains: <span className="font-semibold">{report.place}</span>
          </li>
        )}
        <li>About {formatLek(perDay)} per person per day, as the host sees it</li>
      </ul>
      <ReportedBy
        role={report.role}
        reportedAt={report.createdAt}
        expires={expiryLabel(report.expiresAt, now)}
        now={now}
        demo={report.isDemo}
      />
    </section>
  );
}
