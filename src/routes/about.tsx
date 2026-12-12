import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, BadgeCheck, Bus, MessageCircle, Mic } from "lucide-react";
import type { ReactNode } from "react";

import { BrandLogo, DemoBadge } from "@/components/mikpritesi/brand";
import { ResetDemo } from "@/components/mikpritesi/reset-demo";

const title = "About Mikpritësi — Albania, as it is today";
const description =
  "Mikpritësi shows what a chatbot cannot know: when the furgon really leaves, whether the road is open today and what a fair price is, reported by locals. A buildathon demo.";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: About,
});

function Point({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 rounded-2xl border border-border bg-card p-4 shadow-card">
      <span className="flex size-11 items-center justify-center rounded-full bg-accent text-primary [&_svg]:size-5">
        {icon}
      </span>
      <div className="min-w-0">
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="mt-1 text-muted-foreground">{children}</p>
      </div>
    </li>
  );
}

function About() {
  return (
    <main className="mx-auto max-w-xl space-y-8 px-4 py-6">
      <Link
        to="/"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to the demo
      </Link>

      <section className="space-y-3">
        <BrandLogo priority className="mx-auto w-56" />
        <p className="text-sm font-semibold tracking-wide text-primary uppercase">
          About Mikpritësi
        </p>
        <h1 className="text-3xl font-semibold">Albania, as it is today</h1>
        <p className="text-lg leading-relaxed text-muted-foreground">
          Everything a tourist would search for in Albania, but live and from locals. "Mikpritësi"
          means "the host": the people on the ground tell you how it is today (sot).
        </p>
        <blockquote className="rounded-2xl border-2 border-primary bg-card p-5 font-display text-xl leading-snug shadow-card">
          ChatGPT knows Albania is beautiful. It doesn't know the furgon to Berat leaves at 10:30
          from Sheshi Shqiponja with 6 seats left. Only the driver knows, and now he can tell
          everyone in 10 seconds.
        </blockquote>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-semibold">Why a chatbot can't do this</h2>
        <p className="leading-relaxed text-muted-foreground">
          A chatbot can recommend the best beaches. It cannot know what isn't online: furgons have
          no timetable on the web, a road is open or closed this morning, and a fair price is what
          locals paid this week. Mikpritësi only shows what a person on the ground reported.
        </p>
        <ul className="space-y-3">
          <Point icon={<Mic />} title="A voice note becomes a clear report">
            A driver, host or local says it in Albanian. AI turns it into a card and translates it.
            It never invents a fact: what is missing or vague is asked back, and the reporter
            confirms before anything is published.
          </Point>
          <Point icon={<BadgeCheck />} title="Who said it, when, and until when">
            Every report shows the reporter's role, its age and when it expires. Departures
            disappear when they leave; road reports after 12 hours.
          </Point>
          <Point icon={<Bus />} title="A seat, not just information">
            A tourist holds a seat with one tap, the driver accepts with one tap, and two tourists
            can never get the last seat.
          </Point>
        </ul>
      </section>

      <section className="space-y-3 rounded-2xl bg-secondary p-5">
        <h2 className="text-2xl font-semibold">Ask locals</h2>
        <p className="leading-relaxed">
          Questions are answered only from current reports, each one cited with its age. With no
          report the answer is "No local report yet", and the question goes to the reporters.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-semibold">Travel guide chat</h2>
        <ul className="space-y-3">
          <Point icon={<MessageCircle />} title="Ask the guide">
            A chat guide for trails, what to pack, cash and local customs. For anything that changes
            by the day (furgon times, roads, prices) it sends you to the live reports instead of
            guessing. Tap the chat bubble on the main screen.
          </Point>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-semibold">The guesthouse pickup</h2>
        <p className="leading-relaxed text-muted-foreground">
          Mikpritësi started in Theth: a guest can still ask their guesthouse host to organise the
          last kilometres from the bus stop. Open Theth and choose "Ask your guesthouse for a
          pickup".
        </p>
        <p lang="sq" className="font-display text-lg leading-snug">
          Nuk po ndërtojmë një Uber për fshatin. Po e ndihmojmë mikpritësin ta presë mysafirin që në
          ndalesën e autobusit.
        </p>
      </section>

      <section className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-semibold">About the data</h2>
          <DemoBadge />
        </div>
        <p className="leading-relaxed text-muted-foreground">
          This was built in one day for the AIde buildathon. Town positions are real. Every
          departure, road report, price, local pick, question, guesthouse and person is made up;
          departure points and pick pins are approximate demo locations. There are no real business
          names, people or phone numbers.
        </p>
      </section>

      <section className="space-y-3 rounded-2xl bg-secondary p-5">
        <h2 className="text-xl font-semibold">Demo limitations</h2>
        <ul className="list-disc space-y-2 pl-5 leading-relaxed">
          <li>
            There is no login. Anyone with the link can use both the tourist and the reporter view,
            and can accept or cancel any departure.
          </li>
          <li>
            All data is fictional, and every report, reservation and question is visible to anyone
            with the link.
          </li>
          <li>
            A real pilot would add reporter accounts, so a driver only manages their own departures,
            and a way to rate how reliable a reporter is.
          </li>
        </ul>
      </section>

      <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-card">
        <h2 className="text-xl font-semibold">Before the pitch</h2>
        <p className="leading-relaxed text-muted-foreground">
          Reset the demo so the departures start from the current time again and old reservations
          are gone. You need the demo passcode.
        </p>
        <ResetDemo variant="button" />
      </section>
    </main>
  );
}
