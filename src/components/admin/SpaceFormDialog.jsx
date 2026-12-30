import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { saveSpace } from "@/lib/api/catalog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const EMPTY = {
  name: "",
  category_id: "",
  image_url: "",
  description: "",
  capacity: 20,
  amenities: "",
  rules: "",
  opening_time: "08:00",
  closing_time: "23:00",
  min_hours: 1,
  max_hours: 8,
  min_advance_days: 1,
  min_cancel_days: 2,
  auto_approve: false,
  active: true,
  rate_hour: 0,
  rate_half_day: 0,
  rate_full_day: 0,
  deposit: 0,
  sort_order: 0,
};

export default function SpaceFormDialog({ space, categories, open, onOpenChange, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(
      space
        ? { ...EMPTY, ...space, amenities: (space.amenities || []).join(", ") }
        : { ...EMPTY, category_id: categories[0]?.id || "" },
    );
  }, [space, open, categories]);

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));
  const setNum = (key) => (event) => setForm((prev) => ({ ...prev, [key]: Number(event.target.value) || 0 }));

  const submit = async (event) => {
    event.preventDefault();
    if (!form.category_id) return toast.error("Scegli una categoria");
    setSaving(true);
    try {
      await saveSpace({
        data: {
          id: space?.id,
          name: form.name,
          category_id: form.category_id,
          image_url: form.image_url,
          description: form.description,
          capacity: Number(form.capacity) || 0,
          amenities: String(form.amenities || "")
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
          rules: form.rules,
          opening_time: form.opening_time,
          closing_time: form.closing_time,
          min_hours: Number(form.min_hours) || 1,
          max_hours: Number(form.max_hours) || 8,
          min_advance_days: Number(form.min_advance_days) || 0,
          min_cancel_days: Number(form.min_cancel_days) || 0,
          auto_approve: !!form.auto_approve,
          active: !!form.active,
          rate_hour: Number(form.rate_hour) || 0,
          rate_half_day: Number(form.rate_half_day) || 0,
          rate_full_day: Number(form.rate_full_day) || 0,
          deposit: Number(form.deposit) || 0,
          sort_order: Number(form.sort_order) || 0,
        },
      });
      toast.success(space ? "Spazio aggiornato" : "Spazio creato");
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
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{space ? "Modifica spazio" : "Nuovo spazio"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Nome</Label>
              <Input value={form.name} onChange={set("name")} required />
            </div>
            <div className="space-y-1.5">
              <Label>Categoria</Label>
              <Select value={form.category_id} onValueChange={(value) => setForm((prev) => ({ ...prev, category_id: value }))}>
                <SelectTrigger><SelectValue placeholder="Scegli" /></SelectTrigger>
                <SelectContent>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>URL foto</Label>
            <Input value={form.image_url} onChange={set("image_url")} placeholder="https://…" />
          </div>

          <div className="space-y-1.5">
            <Label>Descrizione</Label>
            <Textarea rows={2} value={form.description} onChange={set("description")} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Capienza (persone)</Label>
              <Input type="number" min={0} value={form.capacity} onChange={setNum("capacity")} />
            </div>
            <div className="space-y-1.5">
              <Label>Dotazioni (separate da virgola)</Label>
              <Input value={form.amenities} onChange={set("amenities")} placeholder="Proiettore, tavoli, wifi" />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Regolamento da accettare</Label>
            <Textarea rows={3} value={form.rules} onChange={set("rules")} placeholder="Orari di silenzio, pulizia finale, divieto di…" />
          </div>

          <div className="rounded-xl border p-3">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Orari e regole</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Apertura</Label>
                <Input type="time" value={form.opening_time} onChange={set("opening_time")} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Chiusura</Label>
                <Input type="time" value={form.closing_time} onChange={set("closing_time")} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Preavviso (giorni)</Label>
                <Input type="number" min={0} value={form.min_advance_days} onChange={setNum("min_advance_days")} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Durata minima (h)</Label>
                <Input type="number" min={0.5} step={0.5} value={form.min_hours} onChange={setNum("min_hours")} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Durata massima (h)</Label>
                <Input type="number" min={0.5} step={0.5} value={form.max_hours} onChange={setNum("max_hours")} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Annullamento (giorni prima)</Label>
                <Input type="number" min={0} value={form.min_cancel_days} onChange={setNum("min_cancel_days")} />
              </div>
            </div>
          </div>

          <div className="rounded-xl border p-3">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tariffe (€)</p>
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="space-y-1.5">
                <Label className="text-xs">A ora</Label>
                <Input type="number" min={0} step="0.5" value={form.rate_hour} onChange={setNum("rate_hour")} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Mezza giornata</Label>
                <Input type="number" min={0} step="0.5" value={form.rate_half_day} onChange={setNum("rate_half_day")} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Giornata</Label>
                <Input type="number" min={0} step="0.5" value={form.rate_full_day} onChange={setNum("rate_full_day")} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Caparra</Label>
                <Input type="number" min={0} step="0.5" value={form.deposit} onChange={setNum("deposit")} />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={!!form.auto_approve} onCheckedChange={(value) => setForm((prev) => ({ ...prev, auto_approve: value }))} />
              Approvazione automatica
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={!!form.active} onCheckedChange={(value) => setForm((prev) => ({ ...prev, active: value }))} />
              Spazio attivo
            </label>
          </div>

          <Button type="submit" className="w-full rounded-full" disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {space ? "Salva modifiche" : "Crea spazio"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}