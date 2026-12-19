import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import { flattenRow } from "../utils/rows";
import type { SearchOption } from "../components/ui";

export function useLookup(endpoint: string, map: (row: Record<string, unknown>) => SearchOption | null) {
  const query = useQuery({
    queryKey: [endpoint],
    queryFn: () => api<{ rows: Array<Record<string, unknown>> }>(endpoint),
    enabled: Boolean(endpoint),
  });
  const options = (query.data?.rows || [])
    .map((row) => map(flattenRow(row)))
    .filter((option): option is SearchOption => Boolean(option));
  return { ...query, options };
}
