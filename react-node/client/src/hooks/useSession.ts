import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import type { SessionUser } from "../types/session";

export function useSession() {
  return useQuery({
    queryKey: ["session"],
    queryFn: () => api<SessionUser>("/api/auth/me"),
    retry: false,
  });
}
