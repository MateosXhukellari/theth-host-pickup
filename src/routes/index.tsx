import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useEffect } from "react";
import { z } from "zod";

import { cn } from "@/lib/utils";

import { DemoStage } from "@/components/mikpritesi/demo-stage";
import { TouristChat } from "@/components/mikpritesi/tourist-chat";
import { ViewToggle } from "@/components/mikpritesi/view-toggle";
import { ReporterView } from "@/components/sot/reporter-view";
import { TouristHome, type TouristPatch } from "@/components/sot/tourist-home";
import { useSotRealtime } from "@/hooks/use-sot-realtime";
import {
  guesthousesQuery,
  inboxQuery,
  isRequestId,
  pickupRequestQuery,
} from "@/lib/pickup-queries";
import { viewOf } from "@/lib/pickup";
import { saveSosSnapshot } from "@/lib/sos";
import { sotQuery } from "@/lib/sot-queries";

const searchSchema = z.object({
  view: z.string().default("tourist").catch("tourist"),
  request: z.string().optional(),
  town: z.string().optional(),
  layers: z.string().optional(),
  ticket: z.string().optional(),
  pickup: z.string().optional(),
  section: z.string().optional(),
});
type Search = z.infer<typeof searchSchema>;
const TOURIST_KEYS = ["request", "town", "layers", "ticket", "pickup", "section"] as const;

/** The tourist's next URL state: a patch value replaces, null removes, anything else is kept. */
function mergeSearch(prev: Search, patch: TouristPatch): Search {
  const next: Search = { view: prev.view };
  for (const key of TOURIST_KEYS) {
    const change = patch[key];
    const value = change === undefined ? prev[key] : change;
    if (value !== null && value !== undefined && value !== "") next[key] = value;
  }
  return next;
}

const title = "Mikpritësi — Albania, as it is today";
const description =
  "Everything a tourist would search for in Albania, but live and from locals: when the furgon leaves and from where, whether the road is open, what a fair price is today.";

export const Route = createFileRoute("/")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ view: search.view, request: search.request }),
  loader: async ({ context, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(sotQuery),
      context.queryClient.ensureQueryData(guesthousesQuery),
      isRequestId(deps.request)
        ? context.queryClient.ensureQueryData(pickupRequestQuery(deps.request))
        : null,
      viewOf(deps.view) === "tourist" ? null : context.queryClient.ensureQueryData(inboxQuery),
    ]);
  },
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: IndexError,
  notFoundComponent: IndexNotFound,
});

function Index() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: guesthouses } = useSuspenseQuery(guesthousesQuery);
  const { data } = useSuspenseQuery(sotQuery);
  useSotRealtime();
  // The SOS page works offline from this copy of the latest local reports.
  useEffect(() => {
    saveSosSnapshot(data);
  }, [data]);
  const mode = viewOf(search.view);

  const tourist = (
    <TouristHome
      data={data}
      guesthouses={guesthouses}
      search={search}
      go={(patch) => {
        // Switching a map layer keeps the reader where they are; opening a page starts at its top.
        const onlyLayers = Object.keys(patch).every((key) => key === "layers");
        void navigate({
          to: ".",
          search: (prev) => mergeSearch(prev, patch),
          resetScroll: !onlyLayers,
        });
      }}
    />
  );
  const reporter = <ReporterView data={data} guesthouses={guesthouses} />;
  const showChat = mode === "tourist" || mode === "demo";

  return (
    <>
      <ViewToggle view={mode} />
      {mode === "demo" ? (
        <DemoStage tourist={tourist} host={reporter} />
      ) : (
        <main
          className={cn(
            "mx-auto max-w-xl px-4 py-6",
            mode === "tourist" && "lg:max-w-6xl lg:px-8 lg:py-8",
          )}
        >
          {mode === "host" ? reporter : tourist}
        </main>
      )}
      {showChat && (
        <TouristChat
          guesthouses={guesthouses}
          hasActiveRequest={isRequestId(search.request)}
          requestStatus={isRequestId(search.request) ? "active" : undefined}
        />
      )}
    </>
  );
}

function IndexError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  console.error(error);
  return (
    <main className="mx-auto max-w-xl px-4 py-12 text-center">
      <h1 className="text-2xl font-semibold">Mikpritësi didn't load</h1>
      <p className="mt-2 text-muted-foreground">Check your connection and try again.</p>
      <button
        type="button"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
        className="mt-6 inline-flex min-h-14 items-center rounded-xl bg-primary px-6 text-base font-semibold text-primary-foreground hover:bg-primary-deep"
      >
        Try again
      </button>
    </main>
  );
}

function IndexNotFound() {
  return (
    <main className="mx-auto max-w-xl px-4 py-12 text-center">
      <h1 className="text-2xl font-semibold">Nothing here</h1>
      <Link
        to="/"
        className="mt-4 inline-block font-medium text-primary underline underline-offset-4"
      >
        Back to Mikpritësi
      </Link>
    </main>
  );
}
