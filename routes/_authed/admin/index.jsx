import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, CalendarOff, Euro, Loader2, Shapes } from "lucide-react";
import { adminListBookings } from "@/lib/api/bookings";
import StatusBadge from "@/components/booking/StatusBadge";
import { Button } from "@/components/ui/button";
import { euro, formatDateLong, addDays, todayISO } from "@/lib/format";

export const Route = createFileRoute("/_authed/admin/")({
  ssr: false,
  component: DashboardPage,
});

function DashboardPage() {
  const today = todayISO();
  const { data, isLoading } = useQuery({
    queryKey: ["admin-bookings", today],
    queryFn: () => adminListBookings({ data: { from: today, to: addDays(today, 60) } }),
  });

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Caricamento…
      </div>
    );
  }

  const bookings = data?.bookings || [];
  const pending = bookings.filter((b) => b.status === "pending");
  const upcoming = bookings.filter((b) => b.status === "approved");
  const unpaid = bookings
    .filter((b) => b.payment_status === "unpaid" && ["pending", "approved"].includes(b.status))
    .reduce((sum, b) => sum + (Number(b.total) || 0), 0);

  const stats = [
    { label: "Richieste in attesa", value: pending.length, icon: CalendarClock, tone: "bg-amber-100 text-amber-800" },
    { label: "Prenotazioni confermate", value: upcoming.length, icon: CalendarClock, tone: "bg-sage-soft text-sage" },
    { label: "Da incassare", value: euro(unpaid), icon: Euro, tone: "bg-clay-soft text-clay" },
    { label: "Spazi gestiti", value: data?.spaces?.length ?? 0, icon: Shapes, tone: "bg-secondary text-foreground" },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Area admin</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl">Panoramica</h1>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" className="rounded-full">
            <Link to="/admin/blocchi">
              <CalendarOff className="mr-2 h-4 w-4" /> Blocca date
            </Link>
          </Button>
          <Button asChild className="rounded-full">
            <Link to="/admin/prenotazioni">Gestisci prenotazioni</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border bg-card p-4">
            <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${stat.tone}`}>
              <stat.icon className="h-4 w-4" />
            </span>
            <p className="mt-3 font-display text-2xl">{stat.value}</p>
            <p className="text-xs text-muted-foreground">{stat.label}</p>
          </div>
        ))}
      </div>

      <section>
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl">Da approvare</h2>
          <Link to="/admin/prenotazioni" className="text-sm text-muted-foreground underline">Vedi tutte</Link>
        </div>
        {pending.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            Nessuna richiesta in attesa. Tutto in ordine.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {pending.slice(0, 6).map((booking) => (
              <div key={booking.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{booking.space_name} · {booking.user_name || booking.user_email}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateLong(booking.date)} · {booking.start_time}–{booking.end_time} · {euro(booking.total)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={booking.status} />
                  <Button asChild size="sm" variant="outline" className="rounded-full">
                    <Link to="/admin/prenotazioni">Gestisci</Link>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}