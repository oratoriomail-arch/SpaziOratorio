import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { saveRole } from "@/lib/api/admin";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const PERMISSIONS = [
  { key: "can_view", label: "Vedere le prenotazioni" },
  { key: "can_approve", label: "Approvare, rifiutare, annullare" },
  { key: "can_edit", label: "Modificare spazi, prezzi e prenotazioni" },
  { key: "can_block", label: "Bloccare le date" },
  { key: "can_manage_payments", label: "Gestire i pagamenti" },
];

const EMPTY = {
  name: "",
  description: "",
  all_spaces: false,
  category_ids: [],
  space_ids: [],
  can_view: true,
  can_approve: false,
  can_edit: false,
  can_block: false,
  can_manage_payments: false,
};

export default function RoleFormDialog({ role, categories, spaces, open, onOpenChange, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(role ? { ...EMPTY, ...role } : EMPTY);
  }, [role, open]);

  const toggle = (key, id) =>
    setForm((prev) => ({
      ...prev,
      [key]: prev[key].includes(id) ? prev[key].filter((item) => item !== id) : [...prev[key], id],
    }));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await saveRole({
        data: {
          id: role?.id,
          name: form.name,
          description: form.description,
          all_spaces: form.all_spaces,
          category_ids: form.category_ids,
          space_ids: form.space_ids,
          can_view: form.can_view,
          can_approve: form.can_approve,
          can_edit: form.can_edit,
          can_block: form.can_block,
          can_manage_payments: form.can_manage_payments,
        },
      });
      toast.success(role ? "Ruolo aggiornato" : "Ruolo creato");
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
          <DialogTitle className="font-display text-2xl">{role ? "Modifica ruolo" : "Nuovo ruolo"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Nome del ruolo</Label>
            <Input value={form.name} onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))} placeholder="Responsabile sale" required />
          </div>
          <div className="space-y-1.5">
            <Label>Descrizione</Label>
            <Textarea rows={2} value={form.description} onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))} />
          </div>

          <div className="space-y-2 rounded-xl border p-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Spazi gestiti</p>
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={form.all_spaces} onCheckedChange={(value) => setForm((prev) => ({ ...prev, all_spaces: value }))} />
              Tutti gli spazi
            </label>
            {!form.all_spaces && (
              <>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Categorie</p>
                  {categories.map((category) => (
                    <label key={category.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-1 py-1 text-sm hover:bg-secondary">
                      <Checkbox checked={form.category_ids.includes(category.id)} onCheckedChange={() => toggle("category_ids", category.id)} />
                      {category.name}
                    </label>
                  ))}
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Oppure singoli spazi</p>
                  {spaces.map((space) => (
                    <label key={space.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-1 py-1 text-sm hover:bg-secondary">
                      <Checkbox checked={form.space_ids.includes(space.id)} onCheckedChange={() => toggle("space_ids", space.id)} />
                      {space.name}
                    </label>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="space-y-2 rounded-xl border p-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Cosa può fare</p>
            {PERMISSIONS.map((permission) => (
              <label key={permission.key} className="flex items-center justify-between gap-3 text-sm">
                {permission.label}
                <Switch
                  checked={!!form[permission.key]}
                  onCheckedChange={(value) => setForm((prev) => ({ ...prev, [permission.key]: value }))}
                />
              </label>
            ))}
          </div>

          <Button type="submit" className="w-full rounded-full" disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {role ? "Salva" : "Crea ruolo"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}