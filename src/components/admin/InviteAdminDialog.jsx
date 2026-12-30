import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { inviteAdmin } from "@/lib/api/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function InviteAdminDialog({ open, onOpenChange, roles, onSaved }) {
  const [form, setForm] = useState({ email: "", full_name: "", team_role_id: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({ email: "", full_name: "", team_role_id: roles[0]?.id || "" });
  }, [open, roles]);

  const submit = async (event) => {
    event.preventDefault();
    if (!form.team_role_id) return toast.error("Crea prima un ruolo");
    setSaving(true);
    try {
      const result = await inviteAdmin({ data: form });
      toast.success(result.activated ? "Amministratore abilitato" : "Invito inviato via email");
      await onSaved?.();
      onOpenChange(false);
    } catch (error) {
      toast.error(error?.message || "Invito non riuscito");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Invita amministratore</DialogTitle>
          <DialogDescription>
            Riceverà un'email per registrarsi: al primo accesso il ruolo viene assegnato automaticamente.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Email</Label>
            <Input type="email" value={form.email} onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))} required />
          </div>
          <div className="space-y-1.5">
            <Label>Nome e cognome</Label>
            <Input value={form.full_name} onChange={(event) => setForm((prev) => ({ ...prev, full_name: event.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label>Ruolo</Label>
            <Select value={form.team_role_id} onValueChange={(value) => setForm((prev) => ({ ...prev, team_role_id: value }))}>
              <SelectTrigger><SelectValue placeholder="Scegli ruolo" /></SelectTrigger>
              <SelectContent>
                {roles.map((role) => (
                  <SelectItem key={role.id} value={role.id}>{role.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" className="w-full rounded-full" disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Invia invito
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}