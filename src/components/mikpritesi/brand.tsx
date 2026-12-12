import logoAsset from "@/assets/mikpritesi-logo.png.asset.json";
import pinAsset from "@/assets/mikpritesi-pin.png.asset.json";
import { cn } from "@/lib/utils";

/** The pin mark alone, for the header. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <img
      src={pinAsset.url}
      alt=""
      width={400}
      height={400}
      className={cn("size-12 object-contain", className)}
    />
  );
}

/** The full logo with the word MIKPRITËSI, for the home hero and the About page. */
export function BrandLogo({ className, priority = false }: { className?: string; priority?: boolean }) {
  return (
    <img
      src={logoAsset.url}
      alt="Mikpritësi"
      width={496}
      height={478}
      fetchPriority={priority ? "high" : "auto"}
      loading={priority ? "eager" : "lazy"}
      className={cn("h-auto w-40 object-contain", className)}
    />
  );
}

/** Every made-up guesthouse, person and price carries this badge. */
export function DemoBadge({ lang = "en", className }: { lang?: "en" | "sq"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full bg-demo px-2 py-0.5 text-[0.65rem] font-bold tracking-wider text-demo-foreground uppercase",
        className,
      )}
    >
      {lang === "sq" ? "Të dhëna demo" : "Demo data"}
    </span>
  );
}
