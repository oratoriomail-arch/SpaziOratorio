import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/AuthContext";
import { bootstrapProfile } from "@/lib/api/auth";

/**
 * Profilo applicativo dell'utente (ruolo, permessi, gruppi).
 * Il primo caricamento allinea il record utente (super admin, inviti).
 */
export function useProfile() {
  const { user, isAuthenticated, isLoadingAuth } = useAuth();

  const query = useQuery({
    queryKey: ["app-profile", user?.id],
    enabled: isAuthenticated && !!user?.id,
    queryFn: () => bootstrapProfile(),
    staleTime: 30_000,
    retry: false,
  });

  return {
    user,
    profile: query.data ?? null,
    isLoading: isLoadingAuth || (isAuthenticated && query.isPending),
    error: query.error,
    refresh: query.refetch,
  };
}