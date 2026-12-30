import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2, Search } from "lucide-react";
import { adminListBookings } from "@/lib/api/bookings";
import BookingDetailDialog from "@/components/admin/BookingDetailDialog";
import StatusBadge from "@/components/booking/StatusBadge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { euro, formatDateLong, todayISO, addDays, STATUS_LABELS } from "@/lib/format";

export const Route = createFileRoute("/_authed/admin/prenotazioni")({
  ssr: false,
  component: AdminBookingsPage,
});

function AdminBookingsPage() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("all");
  const [spaceId, setSpaceId] = useState("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const [range] = useState({ from: addDays(todayISO(), -90), to: addDays(todayISO(), 365) });

  const { data, isLoading } = useQuery({
    queryKey: ["admin-bookings", range.from, range.to, status, spaceId],
    queryFn: () =>
      adminListBookings({
        data: {
          from: range.from,
          to: range.to,
          status,
          spaceId: spaceId === "all" ? undefined : spaceId,
        },
      }),
  });

  const bookings = (data?.bookings || []).filter((booking) => {
    if (!search.trim()) return true;
    const haystack = `${booking.space_name} ${booking.user_name || ""} ${booking.user_email || ""}`.toLowerCase();
    return haystack.includes(search.trim().toLowerCase());
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Gestione</p>
        <h1 className="mt-1 font-display text-3xl sm:text-4xl">Prenotazioni</h1>
      </div>

      <div className="grid gap-2 sm:grid-cols-[1fr_180px_200px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Cerca per spazio o persona…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti gli stati</SelectItem>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <SelectItem key={value} value={value}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={spaceId} onValueChange={setSpaceId}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti gli spazi</SelectItem>
            {(data?.spaces || []).map((space) => (
              <SelectItem key={space.id} value={space.id}>{space.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="flex h-48 items-center justify-center text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Caricamento…
        </div>
      ) : bookings.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          Nessuna prenotazione trovata con questi filtri.
        </p>
      ) : (
        <div className="space-y-2">
          {bookings.map((booking) => (
            <button
              key={booking.id}
              type="button"
              onClick={() => setSelected(booking)}
              className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3 text-left transition-colors hover:border-foreground/20"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{booking.space_name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {formatDateLong(booking.date)} · {booking.start_time}–{booking.end_time} · {booking.user_name || booking.user_email}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {booking.extra_request && booking.extra_request_status === "pending" && (
                  <span className="rounded-full bg-clay-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-clay">
                    Extra
                  </span>
                )}
                <StatusBadge status={booking.payment_status} payment />
                <StatusBadge status={booking.status} />
                <span className="w-16 text-right text-sm font-medium">{euro(booking.total)}</span>
              </div>
            </button>
          ))}
        </div>
      )}

      <BookingDetailDialog
        booking={selected}
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}
        permissions={data?.permissions}
        onUpdated={() => queryClient.invalidateQueries({ queryKey: ["admin-bookings"] })}
      />
    </div>
  );
}