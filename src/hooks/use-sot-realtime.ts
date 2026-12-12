import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { supabase } from "@/integrations/supabase/client";

const TABLES = ["departures", "reservations", "reports", "questions"] as const;

/**
 * Refetches Sot's data when anyone posts, reserves, accepts, cancels or answers. Mounted once
 * per page; a burst of events (a demo reset) becomes one refetch.
 */
export function useSotRealtime() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let timer: number | null = null;
    const refresh = () => {
      if (timer !== null) return;
      timer = window.setTimeout(() => {
        timer = null;
        void queryClient.invalidateQueries({ queryKey: ["sot"] });
      }, 150);
    };
    const channel = supabase.channel(`sot-${Math.random().toString(36).slice(2)}`);
    for (const table of TABLES) {
      for (const event of ["INSERT", "UPDATE", "DELETE"] as const) {
        channel.on("postgres_changes", { event, schema: "public", table }, refresh);
      }
    }
    channel.subscribe();

    return () => {
      if (timer !== null) window.clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);
}
