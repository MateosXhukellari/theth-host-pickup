import {
  Banknote,
  Bus,
  CarFront,
  Home,
  Map as MapIcon,
  MessageCircleQuestion,
  Siren,
  Sparkles,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { langAttrs, type TouristLang } from "@/lib/pickup";
import { SECTION_WORDS, SECTIONS, type SectionId } from "@/lib/sections";
import { cn } from "@/lib/utils";

export const SECTION_ICONS: Record<SectionId, LucideIcon> = {
  map: MapIcon,
  furgons: Bus,
  roads: TriangleAlert,
  village: Home,
  prices: Banknote,
  picks: Sparkles,
  ask: MessageCircleQuestion,
  pickup: CarFront,
  sos: Siren,
};

export function sectionDomId(id: SectionId): string {
  return `sec-${id}`;
}

/** The scroller the sections live in: the demo phone frame when it scrolls, otherwise the page. */
function scrollRoot(element: Element): Element | null {
  const frame = element.closest("[data-phone-frame]");
  if (!frame) return null;
  return window.getComputedStyle(frame).overflowY === "visible" ? null : frame;
}

/** Sticky chips that jump to each section and mark the one in view. */
export function SectionNav({ ids, lang }: { ids: readonly SectionId[]; lang: TouristLang }) {
  const nav = useRef<HTMLElement>(null);
  const [active, setActive] = useState<SectionId | null>(ids[0] ?? null);
  const joined = ids.join(",");

  useEffect(() => {
    const element = nav.current;
    if (!element) return;
    const wanted = joined.split(",");
    const list = SECTIONS.filter((id) => wanted.includes(id));
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target.getAttribute("data-section") ?? "";
          if (entry.isIntersecting) visible.add(id);
          else visible.delete(id);
        }
        // The section crossing a line a third of the way down is the one being read.
        const first = list.find((id) => visible.has(id));
        if (first) setActive(first);
      },
      { root: scrollRoot(element), rootMargin: "-30% 0px -60% 0px" },
    );
    for (const id of list) {
      const section = document.getElementById(sectionDomId(id));
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, [joined]);

  useEffect(() => {
    const element = nav.current;
    const chip = element?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!element || !chip) return;
    // Keep the active chip in view by scrolling the chip row only, never the page.
    const left = chip.offsetLeft - (element.clientWidth - chip.offsetWidth) / 2;
    element.scrollTo({ left, behavior: "auto" });
  }, [active]);

  const words = SECTION_WORDS[lang];
  return (
    <nav
      ref={nav}
      aria-label={words.nav}
      {...langAttrs(lang)}
      className="section-nav sticky z-10 -mx-4 flex gap-2 overflow-x-auto border-b border-border bg-background/95 px-4 py-2 backdrop-blur-sm [scrollbar-width:none] @4xl:mx-0 @4xl:flex-wrap @4xl:overflow-visible @4xl:px-0"
    >
      {ids.map((id) => {
        const Icon = SECTION_ICONS[id];
        const on = active === id;
        return (
          <button
            key={id}
            type="button"
            aria-current={on ? "true" : undefined}
            onClick={() => {
              const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
              document
                .getElementById(sectionDomId(id))
                ?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
              setActive(id);
            }}
            className={cn(
              "inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full border-2 px-4 text-base font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ring",
              id === "sos"
                ? on
                  ? "border-destructive bg-destructive text-destructive-foreground"
                  : "border-destructive text-destructive"
                : on
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card hover:border-stone",
            )}
          >
            <Icon className="size-5" aria-hidden="true" />
            {words[id][0]}
          </button>
        );
      })}
    </nav>
  );
}
