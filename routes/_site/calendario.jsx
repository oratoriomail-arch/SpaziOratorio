import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import { getAvailability } from "@/lib/api/bookings";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DayView,
  MonthView,
  WeekView,
  startOfWeek,
  useBusySegments,
} from "@/components/booking/AvailabilityCalendar";
import { addDays, formatDateLong, parseISODate, toISODate, todayISO } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_site/calendario")({
  head: () => ({
    meta: [
      { title: "Calendario disponibilità · Oratorio" },
      { name: "description", content: "Disponibilità in tempo reale di sale, aule e campi dell'oratorio." },
    ],
  }),
  component: CalendarPage,
});

const VIEWS = [
  { key: "day", label: "Giorno" },
  { key: "week", label: "Settimana" },
  { key: "month", label: "Mese" },
];

function CalendarPage() {
  const [view, setView] = useState("month");
  const [date, setDate] = useState(todayISO());
  const [categoryId, setCategoryId] = useState("all");
  const [spaceId, setSpaceId] = useState("all");

  const { from, to } = useMemo(() => {
    if (view === "day") return { from: date, to: date };
    if (view === "week") {
      const start = startOfWeek(date);
      return { from: start, to: addDays(start, 6) };
    }
    const d = parseISODate(date);
    const first = toISODate(new Date(d.getFullYear(), d.getMonth(), 1));
    const last = toISODate(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    return { from: first, to: last };
  }, [view, date]);

  const { data, isLoading } = useQuery({
    queryKey: ["availability", from, to, categoryId, spaceId],
    queryFn: () =>
      getAvailability({
        data: {
          from,
          to,
          categoryId: categoryId === "all" ? undefined : categoryId,
          spaceId: spaceId === "all" ? undefined : spaceId,
        },
      }),
  });

  const spaces = data?.spaces || [];
  const { segments, freeMinutes } = useBusySegments({ data, spaces });

  const shift = (direction) => {
    if (view === "day") return setDate(addDays(date, direction));
    if (view === "week") return setDate(addDays(date, direction * 7));
    const d = parseISODate(date);
    setDate(toISODate(new Date(d.getFullYear(), d.getMonth() + direction, 1)));
  };

  const title =
    view === "day"
      ? formatDateLong(date)
      : view === "week"
        ? `${formatDateLong(from).replace(/^\w+ /, "")} – ${formatDateLong(to).replace(/^\w+ /, "")}`
        : new Date(parseISODate(date)).toLocaleDateString("it-IT", { month: "long", year: "numeric" });

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="max-w-2xl">
        <p className="eyebrow">Disponibilità</p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl">Calendario degli spazi</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Gli orari mostrati sono sempre aggiornati: se una fascia è occupata non può essere prenotata due volte.
        </p>
      </div>

      <div className="mt-8 flex flex-col gap-3 rounded-2xl border bg-card p-3 sm:flex-row sm:items-center">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <Select value={categoryId} onValueChange={(v) => { setCategoryId(v); setSpaceId("all"); }}>
            <SelectTrigger className="sm:w-[170px]"><SelectValue placeholder="Categoria" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutte le categorie</SelectItem>
              {(data?.categories || []).map((category) => (
                <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={spaceId} onValueChange={setSpaceId}>
            <SelectTrigger className="sm:w-[170px]"><SelectValue placeholder="Spazio" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutti gli spazi</SelectItem>
              {spaces.map((space) => (
                <SelectItem key={space.id} value={space.id}>{space.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex rounded-full bg-secondary p-1 text-xs font-medium sm:ml-auto">
          {VIEWS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setView(item.key)}
              className={cn(
                "flex-1 rounded-full px-3 py-1.5 transition-colors sm:flex-none",
                view === item.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <h2 className="font-display text-xl capitalize sm:text-2xl">{title}</h2>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" className="rounded-full" onClick={() => setDate(todayISO())}>
            Oggi
          </Button>
          <Button variant="ghost" size="icon" className="rounded-full" onClick={() => shift(-1)} aria-label="Precedente">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="rounded-full" onClick={() => shift(1)} aria-label="Successivo">
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="mt-5 rounded-2xl border bg-card p-4 sm:p-6">
        {isLoading ? (
          <div className="flex h-40 items-center justify-center text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Caricamento disponibilità…
          </div>
        ) : view === "day" ? (
          <DayView spaces={spaces} date={date} segments={segments} />
        ) : view === "week" ? (
          <WeekView spaces={spaces} date={date} segments={segments} onSelectDay={(day) => { setDate(day); setView("day"); }} />
        ) : (
          <MonthView spaces={spaces} date={date} freeMinutes={freeMinutes} onSelectDay={(day) => { setDate(day); setView("day"); }} />
        )}
      </div>
    </div>
  );
}