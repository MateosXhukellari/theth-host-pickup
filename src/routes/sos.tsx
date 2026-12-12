import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { SosScreen } from "@/components/sot/sos-screen";
import { isTown } from "@/lib/sot";

const title = "SOS — Mikpritësi";
const description =
  "Emergency help in rural Albania that works offline: an Albanian message to show a local, the nearest clinic, and locals with a car or first-aid skills.";

// No loader on purpose: this page must open from the saved copy when there is no signal.
export const Route = createFileRoute("/sos")({
  validateSearch: z.object({ town: z.string().optional() }),
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
    ],
  }),
  component: Sos,
});

function Sos() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <main className="mx-auto max-w-xl px-4 py-6">
      <SosScreen
        town={isTown(search.town) ? search.town : "theth"}
        onTown={(town) => void navigate({ to: ".", search: { town }, replace: true })}
      />
    </main>
  );
}
