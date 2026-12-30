import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { saveGroup } from "@/lib/api/admin";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function GroupFormDialog({ group, users, open, onOpenChange, onSaved }) {
  const [form, setForm] = useState({ name: "", description: "", discount_percent: 0, free: false, active: true, member_ids: [] });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({
      name: group?.name || "",
      description: group?.description || "",
      discount_percent: group?.discount_percent ?? 0,
      free: !!group?.free,
      active: group?.active !== false,
      member_ids: group?.member_ids || [],
    });
  }, [group, open]);

  const toggleMember = (id, checked) =>
    setForm((prev) => ({
      ...prev,
      member_ids: checked ? [...prev.member_ids, id] : prev.member_ids.filter((item) => item !== id),
    }));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await saveGroup({
        data: {
          id: group?.id,
          name: form.name,
          description: form.description,
          discount_percent: Number(form.discount_percent) || 0,
          free: form.free,
          active: form.active,
          member_ids: form.member_ids,
        },
      });
      toast.success(group ? "Gruppo aggiornato" : "Gruppo creato");
      await onSaved?.();
      onOpenChange(false);
    } catch (error) {
      toast.error(error?.message || "Salvataggio non riuscito");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{group ? "Modifica gruppo" : "Nuovo gruppo"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Nome</Label>
            <Input value={form.name} onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))} required />
          </div>
          <div className="space-y-1.5">
            <Label>Descrizione</Label>
            <Textarea rows={2} value={form.description} onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Sconto (%)</Label>
              <Input
                type="number"
                min={0}
                max={100}
                value={form.discount_percent}
                onChange={(event) => setForm((prev) => ({ ...prev, discount_percent: event.target.value }))}
                disabled={form.free}
              />
            </div>
            <label className="mt-6 flex items-center gap-2 text-sm">
              <Switch checked={form.free} onCheckedChange={(value) => setForm((prev) => ({ ...prev, free: value }))} />
              Gratuito
            </label>
          </div>

          <div className="space-y-1.5">
            <Label>Membri ({form.member_ids.length})</Label>
            <div className="max-h-52 space-y-1 overflow-y-auto rounded-xl border p-2">
              {users.map((user) => (
                <label key={user.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-secondary">
                  <Checkbox checked={form.member_ids.includes(user.id)} onCheckedChange={(value) => toggleMember(user.id, !!value)} />
                  <span className="min-w-0 flex-1 truncate">{user.full_name || user.email}</span>
                  <span className="truncate text-[11px] text-muted-foreground">{user.email}</span>
                </label>
              ))}
              {users.length === 0 && <p className="p-2 text-xs text-muted-foreground">Nessun utente registrato.</p>}
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <Switch checked={form.active} onCheckedChange={(value) => setForm((prev) => ({ ...prev, active: value }))} />
            Gruppo attivo
          </label>

          <Button type="submit" className="w-full rounded-full" disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {group ? "Salva" : "Crea gruppo"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}