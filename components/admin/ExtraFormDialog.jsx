import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { saveExtra } from "@/lib/api/catalog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function ExtraFormDialog({ extra, open, onOpenChange, onSaved }) {
  const [form, setForm] = useState({ name: "", description: "", price: 0, unit: "servizio", active: true });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({
      name: extra?.name || "",
      description: extra?.description || "",
      price: extra?.price ?? 0,
      unit: extra?.unit || "servizio",
      active: extra?.active !== false,
    });
  }, [extra, open]);

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await saveExtra({
        data: {
          id: extra?.id,
          name: form.name,
          description: form.description,
          price: Number(form.price) || 0,
          unit: form.unit,
          active: form.active,
          sort_order: extra?.sort_order ?? 0,
        },
      });
      toast.success(extra ? "Extra aggiornato" : "Extra creato");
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
          <DialogTitle className="font-display text-2xl">{extra ? "Modifica extra" : "Nuovo extra"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Nome</Label>
            <Input value={form.name} onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Prezzo (€)</Label>
              <Input type="number" min={0} step="0.5" value={form.price} onChange={(event) => setForm((prev) => ({ ...prev, price: event.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Unità</Label>
              <Input value={form.unit} onChange={(event) => setForm((prev) => ({ ...prev, unit: event.target.value }))} placeholder="pz, servizio" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Descrizione</Label>
            <Textarea rows={2} value={form.description} onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={form.active} onCheckedChange={(value) => setForm((prev) => ({ ...prev, active: value }))} />
            Disponibile
          </label>
          <Button type="submit" className="w-full rounded-full" disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {extra ? "Salva" : "Crea extra"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}