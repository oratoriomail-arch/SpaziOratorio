import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { CalendarDays, Clock, Loader2, MapPin, MessageSquare, XCircle } from "lucide-react";
import { toast } from "sonner";
import SiteShell from "@/components/SiteShell";
import StatusBadge from "@/components/booking/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cancelBooking, listMyBookings } from "@/lib/api/bookings";
import { euro, formatDateLong, todayISO } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/prenotazioni")({
  ssr: false,
  head: () => ({ meta: [{ title: "Le mie prenotazioni · Oratorio" }] }),
  component: MyBookingsPage,
});

function MyBookingsPage() {
  const queryClient = useQueryClient();
  const [toCancel, setToCancel] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ["my-bookings"],
    queryFn: () => listMyBookings(),
  });

  const today = todayISO();
  const upcoming = bookings.filter((b) => b.date >= today && ["pending", "approved"].includes(b.status));
  const past = bookings.filter((b) => !upcoming.includes(b));

  const cancel = async () => {
    setCancelling(true);
    try {
      await cancelBooking({ data: { id: toCancel.id } });
      toast.success("Prenotazione annullata");
      setToCancel(null);
      await queryClient.invalidateQueries({ queryKey: ["my-bookings"] });
    } catch (error) {
      toast.error(error?.message || "Non è stato possibile annullare");
    } finally {
      setCancelling(false);
    }
  };

  return (
    <SiteShell>
      <div className="container-page py-10 sm:py-14">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">Area personale</p>
            <h1 className="mt-2 font-display text-4xl sm:text-5xl">Le mie prenotazioni</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Ogni prenotazione ha uno stato chiaro: in attesa, approvata, rifiutata o annullata.
            </p>
          </div>
          <Button asChild className="rounded-full">
            <Link to="/calendario">
              <CalendarDays className="mr-2 h-4 w-4" />
              Nuova prenotazione
            </Link>
          </Button>
        </div>

        {isLoading ? (
          <div className="flex h-48 items-center justify-center text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Caricamento…
          </div>
        ) : (
          <div className="mt-8 space-y-10">
            <section>
              <h2 className="font-display text-xl">In arrivo</h2>
              {upcoming.length === 0 ? (
                <div className="mt-3 rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                  Nessuna prenotazione attiva. <Link to="/" className="underline">Scopri gli spazi</Link>.
                </div>
              ) : (
                <div className="mt-3 grid gap-3">
                  {upcoming.map((booking) => (
                    <BookingCard key={booking.id} booking={booking} onCancel={() => setToCancel(booking)} />
                  ))}
                </div>
              )}
            </section>

            <section>
              <h2 className="font-display text-xl">Storico</h2>
              {past.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">Nessuna prenotazione passata.</p>
              ) : (
                <div className="mt-3 grid gap-3">
                  {past.map((booking) => (
                    <BookingCard key={booking.id} booking={booking} muted />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      <AlertDialog open={!!toCancel} onOpenChange={(open) => !open && setToCancel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Annullare la prenotazione?</AlertDialogTitle>
            <AlertDialogDescription>
              {toCancel && `${toCancel.space_name} · ${formatDateLong(toCancel.date)} · ${toCancel.start_time}–${toCancel.end_time}`}
              <br />
              La prenotazione resterà nello storico come annullata e lo spazio tornerà disponibile.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelling}>Torna indietro</AlertDialogCancel>
            <AlertDialogAction onClick={(event) => { event.preventDefault(); cancel(); }} disabled={cancelling}>
              {cancelling ? "Annullamento…" : "Annulla prenotazione"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SiteShell>
  );
}

function BookingCard({ booking, onCancel, muted }) {
  return (
    <article
      className={cn(
        "rounded-2xl border bg-card p-4 sm:p-5",
        muted && "opacity-80",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-lg">{booking.space_name}</h3>
            <StatusBadge status={booking.status} />
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" /> {formatDateLong(booking.date)}</span>
            <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> {booking.start_time}–{booking.end_time}</span>
          </p>
        </div>
        <div className="text-right">
          <p className="font-display text-xl">{euro(booking.total)}</p>
          <StatusBadge status={booking.payment_status} payment className="mt-1" />
        </div>
      </div>

      {(booking.extras || []).length > 0 && (
        <p className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground">
          <MapPin className="mt-0.5 h-3 w-3 shrink-0" />
          {booking.extras.map((extra) => `${extra.name} × ${extra.qty}`).join(" · ")}
        </p>
      )}

      {booking.extra_request && (
        <div className="mt-3 rounded-xl bg-sand/60 px-3 py-2 text-xs">
          <p className="flex items-center gap-1.5 font-medium text-foreground">
            <MessageSquare className="h-3 w-3" /> Richiesta extra
            <span className="font-normal text-muted-foreground">
              {booking.extra_request_status === "approved"
                ? `· approvata (+${euro(booking.price_extra_request)})`
                : booking.extra_request_status === "rejected"
                  ? "· non accettata"
                  : "· in valutazione"}
            </span>
          </p>
          <p className="mt-1 text-muted-foreground">{booking.extra_request}</p>
        </div>
      )}

      {booking.admin_note && (
        <p className="mt-2 rounded-xl bg-secondary px-3 py-2 text-xs text-muted-foreground">
          <strong className="text-foreground">Nota del responsabile:</strong> {booking.admin_note}
        </p>
      )}

      {onCancel && (
        <div className="mt-4 flex justify-end border-t pt-3">
          <Button variant="ghost" size="sm" className="rounded-full text-muted-foreground hover:text-destructive" onClick={onCancel}>
            <XCircle className="mr-1.5 h-3.5 w-3.5" />
            Annulla
          </Button>
        </div>
      )}
    </article>
  );
}