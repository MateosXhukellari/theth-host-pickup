import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ClientOnly, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowRight, Bus } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, type ReactNode } from "react";

import { BrandLogo, DemoBadge } from "@/components/mikpritesi/brand";
import { LanguagePicker } from "@/components/mikpritesi/language-picker";
import { TouristView } from "@/components/mikpritesi/tourist-view";
import { useArrivals } from "@/hooks/use-arrivals";
import { useNow } from "@/hooks/use-now";
import { useTouristLang } from "@/hooks/use-tourist-lang";
import type { Guesthouse } from "@/lib/pickup";
import {
  ageLabel,
  current,
  isTown,
  LAYER_LABELS,
  LAYERS,
  latestOf,
  layersOf,
  nextOnRoute,
  priceGroups,
  quieterNearby,
  toggleLayer,
  townName,
  TOWNS,
  upcoming,
  VILLAGE_LABELS,
  type SotData,
  type TownSlug,
} from "@/lib/sot";
import { translateReports } from "@/lib/sot.functions";
import { cn } from "@/lib/utils";

import { AskLocals } from "./ask-locals";
import { DepartureCard } from "./departure-card";
import { CashCard, HazardCard, PickCard, PriceCard, RoadCard, VillageCard } from "./report-cards";
import { TicketScreen } from "./ticket-screen";

const SotMap = lazy(() => import("./sot-map"));

export interface TouristSearch {
  town?: string | undefined;
  layers?: string | undefined;
  ticket?: string | undefined;
  pickup?: string | undefined;
  request?: string | undefined;
}
/** A change to the tourist's place in the app; null removes a value from the URL. */
export type TouristPatch = { [Key in keyof TouristSearch]?: string | null };

const backLink =
  "inline-flex min-h-12 items-center gap-2 text-base font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring";

function Section({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-2xl font-semibold">
        {title} <span className="font-sans text-lg font-normal text-muted-foreground">({count})</span>
      </h2>
      {children}
    </section>
  );
}
function Nothing({ what }: { what: string }) {
  return (
    <p className="rounded-2xl border border-dashed border-stone bg-card p-4 text-lg text-muted-foreground">
      No local report yet {what}.
    </p>
  );
}

export function TouristHome({
  data,
  guesthouses,
  search,
  go,
}: {
  data: SotData;
  guesthouses: Guesthouse[];
  search: TouristSearch;
  go: (patch: TouristPatch) => void;
}) {
  const queryClient = useQueryClient();
  const [lang, setLang] = useTouristLang();
  const now = useNow(20_000) ?? data.fetchedAt;
  const town: TownSlug | null = isTown(search.town) ? search.town : null;
  const layers = layersOf(search.layers);

  const reports = current(data.reports, now);
  const departures = upcoming(data.departures, now);
  const fresh = useArrivals(departures.map((item) => item.id));

  // Reports are published in Albanian at once; ask for the ones not yet in this tourist's language.
  const translate = useServerFn(translateReports);
  const { mutate: fill } = useMutation({
    mutationFn: translate,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["sot"] }),
  });
  const untranslated = reports
    .filter((item) => item.kind !== "price" && item.kind !== "cash" && item.kind !== "helper" && item.texts[lang] === undefined)
    .map((item) => item.id)
    .join("|");
  const asked = useRef("");
  useEffect(() => {
    const key = `${lang}:${untranslated}`;
    if (untranslated === "" || asked.current === key) return;
    asked.current = key;
    fill({ data: { lang } });
  }, [fill, lang, untranslated]);

  if (search.pickup === "1" || search.request !== undefined) {
    return (
      <div className="space-y-4">
        <Link
          from="/"
          to="/"
          search={(prev) => ({ view: prev.view, town: "theth" })}
          className={backLink}
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
          Back to Theth
        </Link>
        <TouristView
          guesthouses={guesthouses}
          requestId={search.request}
          onCreated={(id) => go({ request: id })}
          onReset={() => go({ request: null, pickup: "1" })}
        />
      </div>
    );
  }

  if (search.ticket !== undefined) {
    return (
      <div className="space-y-4">
        <Link
          from="/"
          to="/"
          search={(prev) => ({ view: prev.view, ...(prev.town ? { town: prev.town } : {}) })}
          className={backLink}
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
          Back to the furgon board
        </Link>
        <TicketScreen
          ticketId={search.ticket}
          data={data}
          now={now}
          lang={lang}
          onTicket={(id) => go({ ticket: id })}
        />
      </div>
    );
  }

  const inTown = (item: { town: TownSlug; toTown: TownSlug | null }) =>
    town === null || item.town === town || item.toTown === town;
  const furgons = departures.filter((item) => town === null || item.from === town);
  const roads = reports.filter((item) => item.kind === "road" && inTown(item));
  const prices = priceGroups(reports.filter((item) => town === null || item.town === town));
  const picks = reports.filter((item) => item.kind === "pick" && (town === null || item.town === town));
  const place = town === null ? "" : townName(town);
  const hazards = reports.filter((item) => item.kind === "hazard" && (town === null || item.town === town));
  const village = town === null ? null : latestOf(reports, "village", town);
  const cash = town === null ? null : latestOf(reports, "cash", town);
  const quieter = town === null ? [] : quieterNearby(town, reports);
  // How each village is tonight, as a coloured dot beside its name.
  const dots = new Map<TownSlug, string>();
  for (const item of TOWNS) {
    const status = latestOf(reports, "village", item.slug)?.villageStatus;
    if (status) dots.set(item.slug, VILLAGE_LABELS[status].dot);
  }

  return (
    <div className="space-y-5">
      {town === null ? (
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
          <BrandLogo priority className="w-28" />
          <div className="min-w-0">
            <h1 className="text-3xl leading-tight font-semibold">Albania, as it is today</h1>
            <p className="mt-1 border-t-2 border-gold pt-1 text-lg text-muted-foreground">
              Live from drivers, hosts and locals. Every report shows who said it and when.
            </p>
          </div>
        </div>
      ) : (
        <div>
          <Link
            from="/"
            to="/"
            search={(prev) => ({ view: prev.view, ...(prev.layers ? { layers: prev.layers } : {}) })}
            className={backLink}
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
            All of Albania
          </Link>
          <h1 className="text-4xl leading-tight font-semibold">{place}</h1>
          <p className="mt-1 text-lg text-muted-foreground">What locals report in {place} right now.</p>
        </div>
      )}

      <LanguagePicker lang={lang} onChange={setLang} />

      <div role="group" aria-label="Map layers" className="flex flex-wrap gap-2">
        {LAYERS.map((layer) => {
          const on = layers.includes(layer);
          return (
            <button
              key={layer}
              type="button"
              aria-pressed={on}
              onClick={() => go({ layers: toggleLayer(layers, layer) })}
              className={cn(
                "min-h-12 rounded-full border-2 px-4 text-base font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                on
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card hover:border-stone",
              )}
            >
              {LAYER_LABELS[layer]}
            </button>
          );
        })}
      </div>

      <div className="relative isolate z-0 h-[26rem] overflow-hidden rounded-2xl border border-border shadow-card">
        <ClientOnly fallback={<div className="size-full bg-secondary" />}>
          <Suspense fallback={<div className="size-full bg-secondary" />}>
            <SotMap
              layers={layers}
              departures={departures}
              reports={reports}
              focus={town}
              onTown={(slug) => go({ town: slug })}
            />
          </Suspense>
        </ClientOnly>
      </div>
      <p className="-mt-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <DemoBadge /> Town positions are real. Departure points and pick pins are approximate demo
        locations; road lines join town centres.
      </p>

      {town === null && (
        <nav aria-label="Towns" className="grid grid-cols-2 gap-2">
          {TOWNS.map((item) => {
            const leaving = departures.filter(
              (departure) => departure.from === item.slug && departure.status === "active",
            ).length;
            return (
              <Link
                key={item.slug}
                from="/"
                to="/"
                search={(prev) => ({ ...prev, town: item.slug })}
                className="flex min-h-14 items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 text-lg font-semibold hover:border-stone focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="min-w-0 truncate">
                  {dots.get(item.slug) ?? ""} {item.name}
                </span>
                {leaving > 0 && (
                  <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-sm font-bold text-accent-foreground">
                    {leaving} <span className="sr-only">furgons leaving</span>
                    <Bus className="inline size-4" aria-hidden="true" />
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      )}

      {hazards.length > 0 && (
        <section aria-labelledby="hazards-now" className="space-y-3">
          <h2 id="hazards-now" className="text-2xl font-semibold text-destructive">
            {town === null ? "Hazards right now" : `Take care around ${place}`}{" "}
            <span className="font-sans text-lg font-normal">({hazards.length})</span>
          </h2>
          <ul className="space-y-3">
            {hazards.map((item) => (
              <HazardCard key={item.id} report={item} lang={lang} now={now} showTown={town === null} />
            ))}
          </ul>
        </section>
      )}

      {village && <VillageCard report={village} lang={lang} now={now} />}
      {village?.villageStatus && quieter.length > 0 && (
        <section aria-labelledby="quieter-nearby" className="space-y-2 rounded-2xl bg-accent p-4 text-accent-foreground">
          <h2 id="quieter-nearby" className="text-xl font-semibold">
            {place} is {VILLAGE_LABELS[village.villageStatus].en.toLowerCase()}. Quieter villages nearby
          </h2>
          <ul className="space-y-2">
            {quieter.map((option) => (
              <li key={option.town}>
                <Link
                  from="/"
                  to="/"
                  search={(prev) => ({ ...prev, town: option.town })}
                  className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-card px-4 py-2 text-foreground hover:border-stone focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span className="min-w-0">
                    <span className="block text-lg font-semibold">
                      {townName(option.town)}: quiet, {option.report.freeBeds} free beds
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      About {option.km} km in a straight line · host reported{" "}
                      {ageLabel(option.report.createdAt, now)} · see its picks
                    </span>
                  </span>
                  <ArrowRight className="size-5 shrink-0" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {cash && <CashCard report={cash} now={now} />}

      {town === "theth" && (
        <Link
          from="/"
          to="/"
          search={(prev) => ({ view: prev.view, pickup: "1" })}
          className="grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border-2 border-primary bg-accent p-4 text-accent-foreground hover:bg-accent/70 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <span className="min-w-0">
            <span className="block text-xl font-semibold">Ask your guesthouse for a pickup</span>
            <span className="block text-base">
              The bus stops in the centre. Your host organises the last kilometres.
            </span>
          </span>
          <ArrowRight className="size-6 shrink-0" aria-hidden="true" />
        </Link>
      )}

      {layers.includes("furgons") && (
        <Section title={town === null ? "Furgons leaving soon" : `Furgons from ${place}`} count={furgons.length}>
          {furgons.length === 0 ? (
            <Nothing what={town === null ? "of a furgon leaving" : `of a furgon leaving ${place}`} />
          ) : (
            <ul className="space-y-4">
              {furgons.map((item) => (
                <DepartureCard
                  key={item.id}
                  departure={item}
                  lang={lang}
                  now={now}
                  fresh={fresh.has(item.id)}
                  alternative={nextOnRoute(departures, item, 1, now)}
                  onReserved={(id) => go({ ticket: id })}
                />
              ))}
            </ul>
          )}
        </Section>
      )}

      {layers.includes("roads") && (
        <Section title="Roads today" count={roads.length}>
          {roads.length === 0 ? (
            <Nothing what="about roads here" />
          ) : (
            <ul className="space-y-3">
              {roads.map((item) => (
                <RoadCard key={item.id} report={item} lang={lang} now={now} />
              ))}
            </ul>
          )}
        </Section>
      )}

      {layers.includes("prices") && (
        <Section title="Fair prices" count={prices.length}>
          {prices.length === 0 ? (
            <Nothing what="about prices here" />
          ) : (
            <ul className="space-y-3">
              {prices.map((group) => (
                <PriceCard key={group.key} group={group} now={now} showTown={town === null} />
              ))}
            </ul>
          )}
        </Section>
      )}

      {layers.includes("picks") && (
        <Section title="Local picks this week" count={picks.length}>
          {picks.length === 0 ? (
            <Nothing what="of a local pick here" />
          ) : (
            <ul className="space-y-3">
              {picks.map((item) => (
                <PickCard key={item.id} report={item} lang={lang} now={now} />
              ))}
            </ul>
          )}
        </Section>
      )}

      <AskLocals questions={data.questions} lang={lang} now={now} />
    </div>
  );
}
