import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2, Pencil, Plus, ShieldAlert, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { adminContext, deleteRole, listStaff, removeAdmin, revokeInvite, updateAdmin } from "@/lib/api/admin";
import RoleFormDialog from "@/components/admin/RoleFormDialog";
import InviteAdminDialog from "@/components/admin/InviteAdminDialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authed/admin/team")({
  ssr: false,
  component: AdminTeamPage,
});

const PERM_LABELS = [
  ["can_approve", "approva"],
  ["can_edit", "modifica"],
  ["can_block", "blocca"],
  ["can_manage_payments", "pagamenti"],
];

function AdminTeamPage() {
  const context = useQuery({ queryKey: ["admin-context"], queryFn: () => adminContext() });
  const staff = useQuery({ queryKey: ["admin-staff"], queryFn: () => listStaff(), retry: false });
  const [roleOpen, setRoleOpen] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [inviteOpen, setInviteOpen] = useState(false);

  if (context.isLoading || staff.isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Caricamento…
      </div>
    );
  }

  if (staff.error) {
    return (
      <div className="rounded-2xl border bg-card p-8 text-center">
        <ShieldAlert className="mx-auto h-8 w-8 text-clay" />
        <p className="mt-3 font-display text-xl">Solo il super amministratore</p>
        <p className="mt-1 text-sm text-muted-foreground">Questa sezione gestisce amministratori e ruoli.</p>
      </div>
    );
  }

  const roles = staff.data?.roles || [];
  const admins = staff.data?.admins || [];
  const invites = staff.data?.invites || [];
  const categories = context.data?.categories || [];
  const spaces = context.data?.allSpaces || [];
  const roleName = Object.fromEntries(roles.map((role) => [role.id, role.name]));

  const removeRole = async (role) => {
    try {
      await deleteRole({ data: { id: role.id } });
      toast.success("Ruolo eliminato");
      staff.refetch();
    } catch (error) {
      toast.error(error?.message || "Eliminazione non riuscita");
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Sicurezza</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl">Admin e ruoli</h1>
          <p className="mt-1 text-sm text-muted-foreground">Ogni ruolo decide quali spazi e quali azioni sono consentite.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="rounded-full" onClick={() => { setEditingRole(null); setRoleOpen(true); }}>
            <Plus className="mr-2 h-4 w-4" /> Nuovo ruolo
          </Button>
          <Button className="rounded-full" onClick={() => setInviteOpen(true)}>
            <UserPlus className="mr-2 h-4 w-4" /> Invita admin
          </Button>
        </div>
      </div>

      <section>
        <h2 className="font-display text-xl">Ruoli</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {roles.map((role) => (
            <div key={role.id} className="rounded-xl border bg-card p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{role.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {role.all_spaces
                      ? "Tutti gli spazi"
                      : `${(role.category_ids || []).length} categorie · ${(role.space_ids || []).length} spazi`}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" onClick={() => { setEditingRole(role); setRoleOpen(true); }}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full text-muted-foreground hover:text-destructive" onClick={() => removeRole(role)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {PERM_LABELS.filter(([key]) => role[key]).map(([key, label]) => (
                  <span key={key} className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">{label}</span>
                ))}
              </div>
            </div>
          ))}
          {roles.length === 0 && (
            <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground sm:col-span-2">
              Nessun ruolo: creane uno prima di invitare amministratori.
            </p>
          )}
        </div>
      </section>

      <section>
        <h2 className="font-display text-xl">Amministratori</h2>
        <div className="mt-3 space-y-2">
          {admins.map((admin) => (
            <div key={admin.id} className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{admin.full_name || admin.email}</p>
                <p className="truncate text-xs text-muted-foreground">{admin.email}</p>
              </div>
              {admin.app_role === "super_admin" ? (
                <span className="rounded-full bg-clay-soft px-2.5 py-1 text-[11px] font-semibold text-clay">Super admin</span>
              ) : (
                <>
                  <Select
                    value={admin.team_role_id || ""}
                    onValueChange={async (value) => {
                      try {
                        await updateAdmin({ data: { userId: admin.id, team_role_id: value } });
                        toast.success("Ruolo aggiornato");
                        staff.refetch();
                      } catch (error) {
                        toast.error(error?.message || "Aggiornamento non riuscito");
                      }
                    }}
                  >
                    <SelectTrigger className="h-8 w-[170px] text-xs"><SelectValue placeholder="Senza ruolo" /></SelectTrigger>
                    <SelectContent>
                      {roles.map((role) => (
                        <SelectItem key={role.id} value={role.id}>{role.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="rounded-full text-muted-foreground hover:text-destructive"
                    onClick={async () => {
                      try {
                        await removeAdmin({ data: { userId: admin.id } });
                        toast.success("Accesso admin rimosso");
                        staff.refetch();
                      } catch (error) {
                        toast.error(error?.message || "Operazione non riuscita");
                      }
                    }}
                  >
                    Rimuovi
                  </Button>
                </>
              )}
            </div>
          ))}
        </div>
      </section>

      {invites.length > 0 && (
        <section>
          <h2 className="font-display text-xl">Inviti in attesa</h2>
          <div className="mt-3 space-y-2">
            {invites.map((invite) => (
              <div key={invite.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed bg-card p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{invite.email}</p>
                  <p className="truncate text-xs text-muted-foreground">{roleName[invite.team_role_id] || "Ruolo non assegnato"}</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="rounded-full text-muted-foreground"
                  onClick={async () => {
                    await revokeInvite({ data: { id: invite.id } });
                    toast.success("Invito revocato");
                    staff.refetch();
                  }}
                >
                  Revoca
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      <RoleFormDialog
        role={editingRole}
        categories={categories}
        spaces={spaces}
        open={roleOpen}
        onOpenChange={setRoleOpen}
        onSaved={() => { staff.refetch(); context.refetch(); }}
      />
      <InviteAdminDialog open={inviteOpen} onOpenChange={setInviteOpen} roles={roles} onSaved={staff.refetch} />
    </div>
  );
}