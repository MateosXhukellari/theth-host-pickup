import { queryOptions } from "@tanstack/react-query";

import { getSot } from "./sot.functions";

/** One query for everything Sot shows; realtime events refetch it. */
export const sotQuery = queryOptions({
  queryKey: ["sot"],
  queryFn: () => getSot(),
});
