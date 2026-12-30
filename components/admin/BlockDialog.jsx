import { useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createBlock, previewBlock } from "@/lib/api/blocks";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDateLong, todayISO } from "@/lib/format";

export default function BlockDialog({ open, onOpenChange, spaces, categories, onSaved }) {
  const [form, setForm] = useState({
    scope: "spaces",
    categoryId: "",
    spaceIds: [],
    dateStart: todayISO(),
    dateEnd: todayISO(),
    allDay: true,
    startTime: "09:00",
    endTime: "13:00",
    reason: "",
  });
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);

  const payload = {
    scope: form.scope,
    categoryId: form.scope === "category" ? form.categoryId : undefined,
    spaceIds: form.scope === "spaces" ? form.spaceIds : undefined,
    dateStart: form.dateStart,
    dateEnd: form.dateEnd,
    allDay: form.allDay,
    startTime: form.startTime,
    endTime: form.endTime,
    reason: form.reason,
  };

  const check = async () => {
    if (form.scope === "category" && !form.categoryId) return toast.error("Scegli una categoria");
    if (form.scope === "spaces" && form.spaceIds.length === 0) return toast.error("Scegli almeno uno spazio");
    setBusy(true);
    try {
      const result = await previewBlock({ data: payload });
      if (result.bookings.length === 0) {
        await commit(false);
      } else {
        setPreview(result);
      }
    } catch (error) {
      toast.error(error?.message || "Verifica non riuscita");
    } finally {
      setBusy(false);
    }
  };

  const commit = async (cancelBookings) => {
    setBusy(true);
    try {
      const result = await createBlock({ data: { ...payload, cancelBookings } });
      toast.success(
        result.cancelled > 0
          ? `Blocco creato · ${result.cancelled} prenotazioni annullate e utenti avvisati`
          : "Blocco creato",
      );
      setPreview(null);
      setForm((prev) => ({ ...prev, spaceIds: [], reason: "" }));
      await onSaved?.();
      onOpenChange(false);
    } catch (error) {
      toast.error(error?.message || "Blocco non riuscito");
    } finally {
      setBusy(false);
    }
  };

  const toggleSpace = (id, checked) =>
    setForm((prev) => ({
      ...prev,
      spaceIds: checked ? [...prev.spaceIds, id] : prev.spaceIds.filter((item) => item !== id),
    }));

  return (
    <Dialog open={open} onOpenChange={(value) => { setPreview(null); onOpenChange(value); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Blocca date</DialogTitle>
        </DialogHeader>

        {preview ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="flex items-center gap-2 font-medium">
                <AlertTriangle className="h-4 w-4" />
                Ci sono {preview.bookings.length} prenotazioni in queste date
              </p>
              <p className="mt-1 text-xs">Confermando, verranno annullate e gli utenti avvisati via email.</p>
              <ul className="mt-2 space-y-1 text-xs">
                {preview.bookings.map((booking) => (
                  <li key={booking.id}>
                    {booking.space_name} · {formatDateLong(booking.date)} · {booking.start_time}–{booking.end_time} · {booking.user_name}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="rounded-full" onClick={() => setPreview(null)} disabled={busy}>
                Torna indietro
              </Button>
              <Button className="rounded-full" onClick={() => commit(true)} disabled={busy}>
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Blocca e annulla {preview.bookings.length} prenotazioni
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Ambito del blocco</Label>
              <Select value={form.scope} onValueChange={(value) => setForm((prev) => ({ ...prev, scope: value }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tutti gli spazi</SelectItem>
                  <SelectItem value="category">Una categoria</SelectItem>
                  <SelectItem value="spaces">Spazi selezionati</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {form.scope === "category" && (
              <Select value={form.categoryId} onValueChange={(value) => setForm((prev) => ({ ...prev, categoryId: value }))}>
                <SelectTrigger><SelectValue placeholder="Scegli categoria" /></SelectTrigger>
                <SelectContent>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {form.scope === "spaces" && (
              <div className="max-h-44 space-y-1 overflow-y-auto rounded-xl border p-2">
                {spaces.map((space) => (
                  <label key={space.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-secondary">
                    <Checkbox
                      checked={form.spaceIds.includes(space.id)}
                      onCheckedChange={(value) => toggleSpace(space.id, !!value)}
                    />
                    {space.name}
                  </label>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Dal</Label>
                <Input type="date" value={form.dateStart} onChange={(event) => setForm((prev) => ({ ...prev, dateStart: event.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Al</Label>
                <Input type="date" value={form.dateEnd} onChange={(event) => setForm((prev) => ({ ...prev, dateEnd: event.target.value }))} />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={form.allDay} onCheckedChange={(value) => setForm((prev) => ({ ...prev, allDay: !!value }))} />
              Tutta la giornata
            </label>

            {!form.allDay && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Dalle</Label>
                  <Input type="time" value={form.startTime} onChange={(event) => setForm((prev) => ({ ...prev, startTime: event.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Alle</Label>
                  <Input type="time" value={form.endTime} onChange={(event) => setForm((prev) => ({ ...prev, endTime: event.target.value }))} />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Motivo</Label>
              <Textarea rows={2} value={form.reason} onChange={(event) => setForm((prev) => ({ ...prev, reason: event.target.value }))} placeholder="Manutenzione, evento parrocchiale, festa patronale…" />
            </div>

            <Button className="w-full rounded-full" onClick={check} disabled={busy}>
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Verifica e blocca
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}