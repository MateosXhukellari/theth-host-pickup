import { useCallback, useEffect, useState } from "react";

import { roleSchema, townSchema, type ReporterRole, type TownSlug } from "@/lib/sot";

const STORAGE_KEY = "sot-reporter";

export interface ReporterProfile {
  role: ReporterRole;
  town: TownSlug;
}

/** The reporter's role and home town, remembered in this browser. A driver in Tirana until read. */
export function useReporterProfile(): [ReporterProfile, (next: ReporterProfile) => void] {
  const [profile, setProfile] = useState<ReporterProfile>({ role: "driver", town: "tirana" });

  useEffect(() => {
    try {
      const [role, town] = (window.localStorage.getItem(STORAGE_KEY) ?? "").split(":");
      const savedRole = roleSchema.safeParse(role);
      const savedTown = townSchema.safeParse(town);
      if (savedRole.success && savedTown.success) {
        setProfile({ role: savedRole.data, town: savedTown.data });
      }
    } catch {
      // Storage can be blocked; the choice still works for this visit.
    }
  }, []);

  const choose = useCallback((next: ReporterProfile) => {
    setProfile(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, `${next.role}:${next.town}`);
    } catch {
      // Not remembered, but still applied.
    }
  }, []);

  return [profile, choose];
}
