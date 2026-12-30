import { useEffect, useState } from "react";
import { Check, Loader2, Mail, Pencil, X } from "lucide-react";
import { toast } from "sonner";
import { adminUpdateBooking, decideBooking, sendReminder, setPaymentStatus } from "@/lib/api/bookings";
import StatusBadge from "@/components/booking/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { euro, formatDateLong } from "@/lib/format";

export default function BookingDetailDialog({ booking, open, onOpenChange, permissions, onUpdated }) {
  const [note, setNote] = useState("");
  const [extraDecision, setExtraDecision] = useState("pending");
  const [fee, setFee] = useState("");
  const [edit, setEdit] = useState({ date: "", start: "", end: "" });
  const [showEdit, setShowEdit] = useState(false);
  const [busy, setBusy] = useState("");

  useEffect(() => {
    if (!booking) return;
    setNote(booking.admin_note || "");
    setExtraDecision(booking.extra_request_status || "none");
    setFee(String(booking.price_extra_request || ""));
    setEdit({ date: booking.date, start: booking.start_time, end: booking.end_time });
    setShowEdit(false);
    setBusy("");
  }, [booking]);

  if (!booking) return null;

  const run = async (label, action) => {
    setBusy(label);
    try {
      await action();
      await onUpdated?.();
    } catch (error) {
      toast.error(error?.message || "Operazione non riuscita");
    } finally {
      setBusy("");
    }
  };

  const decide = (action) =>
    run(action, async () => {
      await decideBooking({
        data: {
          id: booking.id,
          action,
          adminNote: note,
          extraStatus: extraDecision,
          extraFee: Number(fee) || 0,
        },
      });
      toast.success(
        action === "approve" ? "Prenotazione approvata" : action === "reject" ? "Prenotazione rifiutata" : action === "cancel" ? "Prenotazione annullata" : "Aggiornamento salvato",
      );
      onOpenChange(false);
    });

  const net = (Number(booking.price_base) || 0) * (1 - (Number(booking.discount_percent) || 0) / 100);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{booking.space_name}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={booking.status} />
          <StatusBadge status={booking.payment_status} payment />
          <span className="text-sm text-muted-foreground">
            {formatDateLong(booking.date)} · {booking.start_time}–{booking.end_time}
          </span>
        </div>

        <div className="rounded-xl bg-sand/50 p-3 text-sm">
          <p className="font-medium">{booking.user_name || booking.user_email}</p>
          <p className="text-xs text-muted-foreground">{booking.user_email}</p>
          {booking.notes && <p className="mt-2 text-xs text-muted-foreground">Note: {booking.notes}</p>}
        </div>

        <div className="space-y-1 text-sm">
          <div className="flex justify-between"><span className="text-muted-foreground">Noleggio</span><span>{euro(booking.price_base)}</span></div>
          {Number(booking.discount_percent) > 0 && (
            <div className="flex justify-between text-sage">
              <span>Sconto gruppo {booking.discount_percent}%</span>
              <span>−{euro(Number(booking.price_base) - net)}</span>
            </div>
          )}
          {Number(booking.price_extras) > 0 && (
            <div className="flex justify-between"><span className="text-muted-foreground">Extra</span><span>{euro(booking.price_extras)}</span></div>
          )}
          {Number(booking.price_extra_request) > 0 && (
            <div className="flex justify-between"><span className="text-muted-foreground">Richieste extra</span><span>{euro(booking.price_extra_request)}</span></div>
          )}
          <div className="flex justify-between border-t pt-1.5 font-medium"><span>Totale</span><span>{euro(booking.total)}</span></div>
          {Number(booking.deposit) > 0 && (
            <div className="flex justify-between text-xs text-muted-foreground"><span>Caparra</span><span>{euro(booking.deposit)}</span></div>
          )}
        </div>

        {booking.extra_request && (
          <div className="space-y-2 rounded-xl border border-clay/20 bg-clay-soft/40 p-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-clay">Richiesta extra dell'utente</p>
            <p className="text-sm">{booking.extra_request}</p>
            {permissions?.can_approve && (
              <div className="grid gap-2 sm:grid-cols-[1fr_110px]">
                <Select value={extraDecision} onValueChange={setExtraDecision}>
                  <SelectTrigger className="bg-card"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">In valutazione</SelectItem>
                    <SelectItem value="approved">Approva con costo</SelectItem>
                    <SelectItem value="rejected">Non accettata</SelectItem>
                    <SelectItem value="none">Nessuna richiesta</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  type="number"
                  min={0}
                  step="0.5"
                  placeholder="Costo €"
                  value={fee}
                  onChange={(event) => setFee(event.target.value)}
                  disabled={extraDecision !== "approved"}
                />
              </div>
            )}
          </div>
        )}

        {permissions?.can_approve && (
          <div className="space-y-1.5">
            <Label htmlFor="admin-note">Nota visibile all'utente</Label>
            <Textarea id="admin-note" rows={2} value={note} onChange={(event) => setNote(event.target.value)} />
          </div>
        )}

        {permissions?.can_manage_payments && (
          <div className="space-y-1.5">
            <Label>Stato pagamento</Label>
            <Select
              value={booking.payment_status}
              onValueChange={(value) =>
                run("payment", async () => {
                  await setPaymentStatus({ data: { id: booking.id, payment_status: value } });
                  toast.success("Stato pagamento aggiornato");
                  await onUpdated?.();
                })
              }
            >
              <SelectTrigger className="bg-card"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="unpaid">Da pagare</SelectItem>
                <SelectItem value="paid">Pagato</SelectItem>
                <SelectItem value="refunded">Rimborsato</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {permissions?.can_edit && (
          <div className="space-y-2">
            <Button variant="outline" size="sm" className="rounded-full" onClick={() => setShowEdit((v) => !v)}>
              <Pencil className="mr-1.5 h-3.5 w-3.5" />
              {showEdit ? "Chiudi modifica orario" : "Modifica data e orario"}
            </Button>
            {showEdit && (
              <div className="grid gap-2 rounded-xl border p-3 sm:grid-cols-3">
                <Input type="date" value={edit.date} onChange={(e) => setEdit({ ...edit, date: e.target.value })} />
                <Input type="time" value={edit.start} onChange={(e) => setEdit({ ...edit, start: e.target.value })} />
                <Input type="time" value={edit.end} onChange={(e) => setEdit({ ...edit, end: e.target.value })} />
                <Button
                  size="sm"
                  className="rounded-full sm:col-span-3"
                  disabled={busy === "edit"}
                  onClick={() =>
                    run("edit", async () => {
                      await adminUpdateBooking({
                        data: { id: booking.id, date: edit.date, startTime: edit.start, endTime: edit.end, adminNote: note },
                      });
                      toast.success("Prenotazione aggiornata");
                      await onUpdated?.();
                    })
                  }
                >
                  {busy === "edit" ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : null}
                  Salva modifiche
                </Button>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-2 border-t pt-3">
          {permissions?.can_approve && booking.status === "pending" && (
            <>
              <Button className="rounded-full" disabled={!!busy} onClick={() => decide("approve")}>
                <Check className="mr-1.5 h-4 w-4" /> Approva
              </Button>
              <Button variant="outline" className="rounded-full" disabled={!!busy} onClick={() => decide("reject")}>
                <X className="mr-1.5 h-4 w-4" /> Rifiuta
              </Button>
            </>
          )}
          {permissions?.can_approve && booking.extra_request && booking.status !== "pending" && (
            <Button variant="outline" className="rounded-full" disabled={!!busy} onClick={() => decide("keep")}>
              Salva decisione extra
            </Button>
          )}
          {permissions?.can_approve && ["pending", "approved"].includes(booking.status) && (
            <Button variant="ghost" className="rounded-full text-muted-foreground" disabled={!!busy} onClick={() => decide("cancel")}>
              Annulla prenotazione
            </Button>
          )}
          {permissions?.can_approve && booking.status === "approved" && (
            <Button
              variant="ghost"
              className="rounded-full text-muted-foreground"
              disabled={busy === "reminder"}
              onClick={() =>
                run("reminder", async () => {
                  await sendReminder({ data: { id: booking.id } });
                  toast.success("Promemoria inviato");
                })
              }
            >
              <Mail className="mr-1.5 h-3.5 w-3.5" /> Promemoria
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}