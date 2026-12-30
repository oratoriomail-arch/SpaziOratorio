import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2, Search } from "lucide-react";
import { listUsers } from "@/lib/api/admin";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authed/admin/utenti")({
  ssr: false,
  component: AdminUsersPage,
});

const ROLE_LABEL = { super_admin: "Super admin", admin: "Amministratore", user: "Utente" };

function AdminUsersPage() {
  const [search, setSearch] = useState("");
  const { data, isLoading } = useQuery({ queryKey: ["admin-users"], queryFn: () => listUsers() });

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Caricamento…
      </div>
    );
  }

  const users = (data?.users || []).filter((user) => {
    if (!search.trim()) return true;
    return `${user.full_name} ${user.email}`.toLowerCase().includes(search.trim().toLowerCase());
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Persone</p>
        <h1 className="mt-1 font-display text-3xl sm:text-4xl">Utenti</h1>
        <p className="mt-1 text-sm text-muted-foreground">Chi ha un account, il ruolo e i gruppi con sconto assegnati.</p>
      </div>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input placeholder="Cerca per nome o email…" value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9" />
      </div>

      {users.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">Nessun utente trovato.</p>
      ) : (
        <div className="space-y-2">
          {users.map((user) => (
            <div key={user.id} className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-xs font-semibold">
                {(user.full_name || user.email || "?").slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{user.full_name || "—"}</p>
                <p className="truncate text-xs text-muted-foreground">{user.email}</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {user.groups.map((group) => (
                  <span key={group} className="rounded-full bg-sage-soft px-2 py-0.5 text-[10px] font-medium text-sage">{group}</span>
                ))}
                {user.discount > 0 && (
                  <span className="rounded-full bg-clay-soft px-2 py-0.5 text-[10px] font-semibold text-clay">
                    {user.discount === 100 ? "gratuito" : `−${user.discount}%`}
                  </span>
                )}
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                  {ROLE_LABEL[user.app_role] || user.app_role}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}