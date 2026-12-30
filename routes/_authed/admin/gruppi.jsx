import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2, Pencil, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { adminContext, deleteGroup, listUsers } from "@/lib/api/admin";
import GroupFormDialog from "@/components/admin/GroupFormDialog";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authed/admin/gruppi")({
  ssr: false,
  component: AdminGroupsPage,
});

function AdminGroupsPage() {
  const context = useQuery({ queryKey: ["admin-context"], queryFn: () => adminContext() });
  const usersQuery = useQuery({ queryKey: ["admin-users"], queryFn: () => listUsers() });
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);

  if (context.isLoading || usersQuery.isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Caricamento…
      </div>
    );
  }

  const groups = context.data?.groups || [];
  const users = usersQuery.data?.users || [];

  const remove = async (group) => {
    try {
      await deleteGroup({ data: { id: group.id } });
      toast.success("Gruppo eliminato");
      await context.refetch();
    } catch (error) {
      toast.error(error?.message || "Eliminazione non riuscita");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Agevolazioni</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl">Gruppi e sconti</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Sconti o gratuità applicati automaticamente agli utenti del gruppo.
          </p>
        </div>
        <Button className="rounded-full" onClick={() => { setEditing(null); setOpen(true); }}>
          <Plus className="mr-2 h-4 w-4" /> Nuovo gruppo
        </Button>
      </div>

      {groups.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          Nessun gruppo: crea ad esempio “Gruppi parrocchiali” con uno sconto dedicato.
        </p>
      ) : (
        <div className="space-y-2">
          {groups.map((group) => (
            <div key={group.id} className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sage-soft text-sage">
                <Users className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {group.name}
                  {group.active === false && <span className="ml-2 text-xs text-muted-foreground">(disattivato)</span>}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {(group.member_ids || []).length} membri
                  {group.description ? ` · ${group.description}` : ""}
                </p>
              </div>
              <span className="rounded-full bg-clay-soft px-2.5 py-1 text-[11px] font-semibold text-clay">
                {group.free ? "gratuito" : `−${group.discount_percent || 0}%`}
              </span>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" className="rounded-full" onClick={() => { setEditing(group); setOpen(true); }}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" className="rounded-full text-muted-foreground hover:text-destructive" onClick={() => remove(group)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <GroupFormDialog
        group={editing}
        users={users}
        open={open}
        onOpenChange={setOpen}
        onSaved={context.refetch}
      />
    </div>
  );
}