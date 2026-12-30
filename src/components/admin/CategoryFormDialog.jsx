import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { saveCategory } from "@/lib/api/catalog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function CategoryFormDialog({ category, open, onOpenChange, onSaved }) {
  const [form, setForm] = useState({ name: "", description: "", active: true });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({
      name: category?.name || "",
      description: category?.description || "",
      active: category?.active !== false,
    });
  }, [category, open]);

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await saveCategory({
        data: {
          id: category?.id,
          name: form.name,
          description: form.description,
          active: form.active,
          sort_order: category?.sort_order ?? 0,
        },
      });
      toast.success(category ? "Categoria aggiornata" : "Categoria creata");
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
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{category ? "Modifica categoria" : "Nuova categoria"}</DialogTitle>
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
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={form.active} onCheckedChange={(value) => setForm((prev) => ({ ...prev, active: value }))} />
            Categoria attiva
          </label>
          <Button type="submit" className="w-full rounded-full" disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {category ? "Salva" : "Crea categoria"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}