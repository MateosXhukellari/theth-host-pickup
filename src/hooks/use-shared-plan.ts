import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { supabase } from "@/integrations/supabase/client";
import { getSharedPlan } from "@/lib/shared-cars.functions";

export const sharedPlanQuery = queryOptions({
  queryKey: ["shared-cars"],
  queryFn: () => getSharedPlan(),
});

/** The shared-car plan, live: refetched when a car is taken or given back, or a request changes. */
export function useSharedPlan() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let timer: number | null = null;
    const refresh = () => {
      if (timer !== null) return;
      timer = window.setTimeout(() => {
        timer = null;
        void queryClient.invalidateQueries({ queryKey: ["shared-cars"] });
      }, 200);
    };
    const channel = supabase.channel(`shared-cars-${Math.random().toString(36).slice(2)}`);
    for (const table of ["shared_cars", "pickup_requests"]) {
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

  return useQuery({ ...sharedPlanQuery, refetchInterval: 20_000 });
}
