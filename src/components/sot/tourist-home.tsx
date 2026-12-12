import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ClientOnly, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowRight, Bus, Siren } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, type ReactNode } from "react";

import { BrandLogo, DemoBadge } from "@/components/mikpritesi/brand";
import { LanguagePicker } from "@/components/mikpritesi/language-picker";
import { SharedBusList } from "@/components/mikpritesi/shared-cars";
import { TouristView } from "@/components/mikpritesi/tourist-view";
import { useArrivals } from "@/hooks/use-arrivals";
import { useNow } from "@/hooks/use-now";
import { useTouristLang } from "@/hooks/use-tourist-lang";
import { langAttrs, type Guesthouse, type TouristLang } from "@/lib/pickup";
import {
  isSection,
  SECTION_PREVIEW,
  SECTION_WORDS,
  SECTIONS,
  type SectionId,
} from "@/lib/sections";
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
  type Report,
  type SotData,
  type TownSlug,
} from "@/lib/sot";
import { translateReports } from "@/lib/sot.functions";
import { cn } from "@/lib/utils";

import { AskLocals } from "./ask-locals";
import { DepartureCard } from "./departure-card";
import { CashCard, HazardCard, PickCard, PriceCard, RoadCard, VillageCard } from "./report-cards";
import { SECTION_ICONS, sectionDomId, SectionNav } from "./section-nav";
import { TicketScreen } from "./ticket-screen";

const SotMap = lazy(() => import("./sot-map"));

export interface TouristSearch {
  town?: string | undefined;
  layers?: string | undefined;
  ticket?: string | undefined;
  pickup?: string | undefined;
  request?: string | undefined;
  section?: string | undefined;
}
/** A change to the tourist's place in the app; null removes a value from the URL. */
export type TouristPatch = { [Key in keyof TouristSearch]?: string | null };

const backLink =
  "inline-flex min-h-12 items-center gap-2 text-base font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring";

const VILLAGE_ORDER = { full: 0, busy: 1, quiet: 2 } as const;

/** One section of the home page: icon, name and a line of description in the tourist's language. */
function HomeSection({
  id,
  lang,
  count,
  seeAll,
  wide = false,
  children,
}: {
  id: SectionId;
  lang: TouristLang;
  count?: number;
  /** Set when the section shows only its first items here. */
  seeAll?: boolean;
  /** On a wide screen, take the full width instead of one of two columns. */
  wide?: boolean;
  children: ReactNode;
}) {
  const Icon = SECTION_ICONS[id];
  const words = SECTION_WORDS[lang];
  const [title, description] = words[id];
  return (
    <section
      id={sectionDomId(id)}
      data-section={id}
      aria-labelledby={`${sectionDomId(id)}-title`}
      className={cn(
        "scroll-mt-36 space-y-3 border-t-2 border-gold pt-5 min-[1200px]:in-data-phone-frame:scroll-mt-16",
        wide && "@4xl:col-span-2",
      )}
    >
      <div {...langAttrs(lang)} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
        <span
          className={cn(
            "flex size-12 items-center justify-center rounded-full",
            id === "sos"
              ? "bg-destructive text-destructive-foreground"
              : "bg-primary text-primary-foreground",
          )}
        >
          <Icon className="size-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 id={`${sectionDomId(id)}-title`} className="text-2xl leading-tight font-semibold">
            {title}
            {count !== undefined && (
              <span className="font-sans text-lg font-normal text-muted-foreground">
                {" "}
                ({count})
              </span>
            )}
          </h2>
          <p className="text-lg text-muted-foreground">{description}</p>
        </div>
      </div>
      {children}
      {seeAll && (
        <Link
          from="/"
          to="/"
          search={(prev) => ({ ...prev, section: id })}
          {...langAttrs(lang)}
          className="flex min-h-14 items-center justify-center gap-2 rounded-xl border-2 border-primary px-4 text-lg font-semibold text-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
        >
          {words.seeAll}
          {count === undefined ? "" : ` (${count})`}
          <ArrowRight className="size-5 rtl:rotate-180" aria-hidden="true" />
        </Link>
      )}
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
    .filter(
      (item) =>
        item.kind !== "price" &&
        item.kind !== "cash" &&
        item.kind !== "helper" &&
        item.texts[lang] === undefined,
    )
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
      <div className="mx-auto max-w-xl space-y-4">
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
      <div className="mx-auto max-w-xl space-y-4">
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
  const here = (item: Report) => town === null || item.town === town;
  const place = town === null ? "" : townName(town);
  // On the home page each section shows its first few items; a town page or "See all" shows all.
  const only = isSection(search.section) ? search.section : null;
  const preview = town === null && only === null;
  const first = <Item,>(items: Item[]): Item[] =>
    preview ? items.slice(0, SECTION_PREVIEW) : items;
  const shows = (id: SectionId) => only === null || only === id;

  const furgons = departures.filter((item) => town === null || item.from === town);
  const roads = reports.filter((item) => item.kind === "road" && inTown(item));
  const hazards = reports.filter((item) => item.kind === "hazard" && here(item));
  const prices = priceGroups(reports.filter(here));
  const picks = reports.filter((item) => item.kind === "pick" && here(item));
  const villages = TOWNS.flatMap((item) => {
    const report = latestOf(reports, "village", item.slug);
    return report?.villageStatus && here(report) ? [{ report, status: report.villageStatus }] : [];
  }).toSorted((a, b) => VILLAGE_ORDER[a.status] - VILLAGE_ORDER[b.status]);
  const cash = TOWNS.flatMap((item) => {
    const report = latestOf(reports, "cash", item.slug);
    return report && here(report) ? [report] : [];
  });
  const village = town === null ? null : latestOf(reports, "village", town);
  const quieter = town === null ? [] : quieterNearby(town, reports);
  // How each village is tonight, as a coloured dot beside its name.
  const dots = new Map<TownSlug, string>();
  for (const item of villages) dots.set(item.report.town, VILLAGE_LABELS[item.status].dot);
  const sosTown = town ?? "theth";

  return (
    <div className={cn("@container space-y-5", only !== null && "mx-auto max-w-3xl")}>
      <div className="grid gap-5 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] @4xl:items-center @4xl:gap-10">
        {only !== null ? (
          <div>
            <Link
              from="/"
              to="/"
              search={(prev) => ({
                view: prev.view,
                ...(prev.town ? { town: prev.town } : {}),
                ...(prev.layers ? { layers: prev.layers } : {}),
              })}
              {...langAttrs(lang)}
              className={backLink}
            >
              <ArrowLeft className="size-5 rtl:rotate-180" aria-hidden="true" />
              {SECTION_WORDS[lang].back}
            </Link>
            {town !== null && <p className="text-lg text-muted-foreground">{place}</p>}
          </div>
        ) : town === null ? (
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
              search={(prev) => ({
                view: prev.view,
                ...(prev.layers ? { layers: prev.layers } : {}),
              })}
              className={backLink}
            >
              <ArrowLeft className="size-5" aria-hidden="true" />
              All of Albania
            </Link>
            <h1 className="text-4xl leading-tight font-semibold">{place}</h1>
            <p className="mt-1 text-lg text-muted-foreground">
              What locals report in {place} right now.
            </p>
          </div>
        )}

        <LanguagePicker lang={lang} onChange={setLang} />
      </div>

      {only === null && <SectionNav ids={SECTIONS} lang={lang} />}

      <div className="grid items-start gap-5 @4xl:grid-cols-2 @4xl:gap-x-10 @4xl:gap-y-8">
        {shows("map") && (
          <HomeSection id="map" lang={lang} wide>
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

            <div className="relative isolate z-0 h-[26rem] overflow-hidden rounded-2xl @4xl:h-[34rem] border border-border shadow-card">
              <ClientOnly fallback={<div className="size-full bg-secondary" />}>
                <Suspense fallback={<div className="size-full bg-secondary" />}>
                  <SotMap
                    layers={layers}
                    departures={departures}
                    reports={reports}
                    focus={town}
                    onTown={(slug) => go({ town: slug, section: null })}
                  />
                </Suspense>
              </ClientOnly>
            </div>
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <DemoBadge /> Town positions are real. Departure points and pick pins are approximate
              demo locations; road lines join town centres.
            </p>

            {town === null && (
              <nav
                aria-label="Towns"
                className="grid grid-cols-2 gap-2 @2xl:grid-cols-3 @4xl:grid-cols-5"
              >
                {TOWNS.map((item) => {
                  const leaving = departures.filter(
                    (departure) => departure.from === item.slug && departure.status === "active",
                  ).length;
                  return (
                    <Link
                      key={item.slug}
                      from="/"
                      to="/"
                      search={(prev) => ({
                        view: prev.view,
                        town: item.slug,
                        ...(prev.layers ? { layers: prev.layers } : {}),
                      })}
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
          </HomeSection>
        )}

        {shows("furgons") && (
          <HomeSection
            id="furgons"
            lang={lang}
            count={furgons.length}
            seeAll={preview && furgons.length > SECTION_PREVIEW}
          >
            {furgons.length === 0 ? (
              <Nothing
                what={town === null ? "of a furgon leaving" : `of a furgon leaving ${place}`}
              />
            ) : (
              <ul className="space-y-4">
                {first(furgons).map((item) => (
                  <DepartureCard
                    key={item.id}
                    departure={item}
                    lang={lang}
                    now={now}
                    fresh={fresh.has(item.id)}
                    alternative={nextOnRoute(departures, item, 1, now)}
                    onReserved={(id) => go({ ticket: id, section: null })}
                  />
                ))}
              </ul>
            )}
          </HomeSection>
        )}

        {shows("roads") && (
          <HomeSection
            id="roads"
            lang={lang}
            count={hazards.length + roads.length}
            seeAll={preview && hazards.length + roads.length > SECTION_PREVIEW}
          >
            {hazards.length + roads.length === 0 && <Nothing what="about roads or hazards here" />}
            {hazards.length > 0 && (
              <>
                <h3 className="text-xl font-semibold text-destructive">
                  {town === null ? "Hazards right now" : `Take care around ${place}`} (
                  {hazards.length})
                </h3>
                <ul className="space-y-3">
                  {(preview ? hazards.slice(0, 2) : hazards).map((item) => (
                    <HazardCard
                      key={item.id}
                      report={item}
                      lang={lang}
                      now={now}
                      showTown={town === null}
                    />
                  ))}
                </ul>
              </>
            )}
            {roads.length > 0 && (
              <>
                <h3 className="text-xl font-semibold">Roads today ({roads.length})</h3>
                <ul className="space-y-3">
                  {(preview ? roads.slice(0, 2) : roads).map((item) => (
                    <RoadCard key={item.id} report={item} lang={lang} now={now} />
                  ))}
                </ul>
              </>
            )}
          </HomeSection>
        )}

        {shows("village") && (
          <HomeSection
            id="village"
            lang={lang}
            count={villages.length}
            seeAll={preview && villages.length > SECTION_PREVIEW}
          >
            {villages.length === 0 && cash.length === 0 && (
              <Nothing what="from a host about this village" />
            )}
            {first(villages).map((item) => (
              <VillageCard key={item.report.id} report={item.report} lang={lang} now={now} />
            ))}
            {village?.villageStatus && quieter.length > 0 && (
              <div className="space-y-2 rounded-2xl bg-accent p-4 text-accent-foreground">
                <h3 className="text-xl font-semibold">
                  {place} is {VILLAGE_LABELS[village.villageStatus].en.toLowerCase()}. Quieter
                  villages nearby
                </h3>
                <ul className="space-y-2">
                  {quieter.map((option) => (
                    <li key={option.town}>
                      <Link
                        from="/"
                        to="/"
                        search={(prev) => ({ view: prev.view, town: option.town })}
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
              </div>
            )}
            {!preview &&
              cash.map((report) => (
                <div key={report.id} className="space-y-1">
                  {town === null && (
                    <p className="text-lg font-semibold">{townName(report.town)}</p>
                  )}
                  <CashCard report={report} now={now} />
                </div>
              ))}
            {preview && cash.length > 0 && (
              <p className="text-base text-muted-foreground">
                Cash, ATM and card info for {cash.length} villages: open a village, or tap See all.
              </p>
            )}
          </HomeSection>
        )}

        {shows("prices") && (
          <HomeSection
            id="prices"
            lang={lang}
            count={prices.length}
            seeAll={preview && prices.length > SECTION_PREVIEW}
          >
            {prices.length === 0 ? (
              <Nothing what="about prices here" />
            ) : (
              <ul className="space-y-3">
                {first(prices).map((group) => (
                  <PriceCard key={group.key} group={group} now={now} showTown={town === null} />
                ))}
              </ul>
            )}
          </HomeSection>
        )}

        {shows("picks") && (
          <HomeSection
            id="picks"
            lang={lang}
            count={picks.length}
            seeAll={preview && picks.length > SECTION_PREVIEW}
          >
            {picks.length === 0 ? (
              <Nothing what="of a local pick here" />
            ) : (
              <ul className="space-y-3">
                {first(picks).map((item) => (
                  <PickCard key={item.id} report={item} lang={lang} now={now} />
                ))}
              </ul>
            )}
          </HomeSection>
        )}

        {shows("ask") && (
          <HomeSection id="ask" lang={lang}>
            <AskLocals questions={data.questions} lang={lang} now={now} heading={false} />
          </HomeSection>
        )}

        {shows("pickup") && (
          <HomeSection id="pickup" lang={lang}>
            <SharedBusList
              limit={preview ? 1 : 10}
              onFollow={(id) => go({ request: id, section: null, town: null })}
            />
            <Link
              from="/"
              to="/"
              search={(prev) => ({ view: prev.view, pickup: "1" })}
              className="grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border-2 border-primary bg-accent p-4 text-accent-foreground hover:bg-accent/70 focus-visible:outline-2 focus-visible:outline-ring"
            >
              <span className="min-w-0">
                <span className="block text-xl font-semibold">
                  Ask your guesthouse for a pickup
                </span>
                <span className="block text-base">
                  The bus stops in the centre of Theth. Your host organises the last kilometres, and
                  guests on the same bus share cars.
                </span>
              </span>
              <ArrowRight className="size-6 shrink-0" aria-hidden="true" />
            </Link>
          </HomeSection>
        )}

        {shows("sos") && (
          <HomeSection id="sos" lang={lang} wide>
            <Link
              to="/sos"
              search={{ town: sosTown }}
              className="grid min-h-20 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-destructive p-4 text-destructive-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <Siren className="size-9" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-2xl font-semibold">
                  Open SOS{town === null ? "" : ` for ${place}`}
                </span>
                <span className="block text-base">
                  An Albanian message to show a local, the nearest clinic, locals with a car. Works
                  offline once this app has been opened.
                </span>
              </span>
              <ArrowRight className="size-6 shrink-0" aria-hidden="true" />
            </Link>
            <p className="text-lg font-semibold">
              112 may not connect here; show this message to a local.
            </p>
          </HomeSection>
        )}
      </div>
    </div>
  );
}
