import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { addDays, formatDateShort, minutesToTime, parseISODate, timeToMinutes, toISODate, monthLabel } from "@/lib/format";

const DAY_LABELS = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];

const startOfWeek = (iso) => {
  const d = parseISODate(iso);
  const shift = (d.getDay() + 6) % 7;
  return addDays(iso, -shift);
};

const blockApplies = (block, space) => {
  if (block.scope === "all") return true;
  if (block.scope === "category") return block.category_id === space.category_id;
  return (block.space_ids || []).includes(space.id);
};

const blockOnDay = (block, date) => block.date_start <= date && block.date_end >= date;

const unionMinutes = (intervals) => {
  if (!intervals.length) return 0;
  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
  let total = 0;
  let [curStart, curEnd] = sorted[0];
  for (const [start, end] of sorted.slice(1)) {
    if (start <= curEnd) curEnd = Math.max(curEnd, end);
    else {
      total += curEnd - curStart;
      [curStart, curEnd] = [start, end];
    }
  }
  return total + (curEnd - curStart);
};

export function useBusySegments({ data, spaces }) {
  return useMemo(() => {
    const segments = (space, date) => {
      const open = timeToMinutes(space.opening_time || "08:00");
      const close = timeToMinutes(space.closing_time || "23:00");
      const items = [];

      (data?.bookings || [])
        .filter((b) => b.space_id === space.id && b.date === date)
        .forEach((b) => {
          const s = Math.max(open, timeToMinutes(b.start_time));
          const e = Math.min(close, timeToMinutes(b.end_time));
          if (e > s) items.push({ start: s, end: e, type: b.status === "pending" ? "pending" : "booked" });
        });

      (data?.blocks || [])
        .filter((b) => blockOnDay(b, date) && blockApplies(b, space))
        .forEach((b) => {
          const s = b.all_day ? open : Math.max(open, timeToMinutes(b.start_time || "00:00"));
          const e = b.all_day ? close : Math.min(close, timeToMinutes(b.end_time || "23:59"));
          if (e > s) items.push({ start: s, end: e, type: "blocked", reason: b.reason });
        });

      return { open, close, items };
    };

    const freeMinutes = (space, date) => {
      const { open, close, items } = segments(space, date);
      const total = Math.max(0, close - open);
      return Math.max(0, total - unionMinutes(items.map((i) => [i.start, i.end])));
    };

    return { segments, freeMinutes };
  }, [data, spaces]);
}

const segmentTone = {
  booked: "bg-sage/80",
  pending: "bg-amber-400/80",
  blocked: "bg-clay/50",
};

export function SpaceTimeline({ space, date, segments, onSelect }) {
  const { open, close, items } = segments(space, date);
  const total = Math.max(1, close - open);
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <button
          type="button"
          onClick={() => onSelect?.(space)}
          className="truncate text-sm font-medium hover:text-clay"
        >
          {space.name}
        </button>
        <span className="shrink-0 text-[11px] text-muted-foreground">
          {space.opening_time}–{space.closing_time}
        </span>
      </div>
      <div className="relative h-7 overflow-hidden rounded-lg bg-secondary">
        {items.map((item, index) => (
          <div
            key={index}
            title={item.reason || (item.type === "pending" ? "In attesa di conferma" : "Occupato")}
            className={cn("absolute inset-y-0 rounded-md", segmentTone[item.type])}
            style={{
              left: `${((item.start - open) / total) * 100}%`,
              width: `${((item.end - item.start) / total) * 100}%`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

export function DayView({ spaces, date, segments }) {
  if (!spaces.length) return <EmptyState />;
  return (
    <div className="space-y-4">
      {spaces.map((space) => (
        <SpaceTimeline key={space.id} space={space} date={date} segments={segments} />
      ))}
      <Legend />
    </div>
  );
}

export function WeekView({ spaces, date, segments, onSelectDay }) {
  const start = startOfWeek(date);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  if (!spaces.length) return <EmptyState />;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[620px] border-separate border-spacing-y-1 text-sm">
        <thead>
          <tr>
            <th className="w-36 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Spazio</th>
            {days.map((day) => (
              <th key={day} className="text-center text-[11px] font-medium text-muted-foreground">
                {DAY_LABELS[(parseISODate(day).getDay() + 6) % 7]}
                <button type="button" onClick={() => onSelectDay(day)} className="mt-0.5 block w-full font-display text-base text-foreground hover:text-clay">
                  {parseISODate(day).getDate()}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {spaces.map((space) => (
            <tr key={space.id}>
              <td className="pr-2 text-xs font-medium">{space.name}</td>
              {days.map((day) => {
                const { open, close, items } = segments(space, day);
                const free = Math.max(0, close - open - unionMinutes(items.map((i) => [i.start, i.end])));
                const ratio = free / Math.max(1, close - open);
                return (
                  <td key={day} className="px-0.5">
                    <button
                      type="button"
                      onClick={() => onSelectDay(day)}
                      className={cn(
                        "flex h-9 w-full items-center justify-center rounded-lg text-[11px] font-medium transition-transform hover:scale-[1.03]",
                        ratio > 0.99
                          ? "bg-sage-soft text-sage"
                          : ratio > 0.2
                            ? "bg-amber-100 text-amber-800"
                            : "bg-secondary text-muted-foreground",
                      )}
                    >
                      {ratio > 0.99 ? "libero" : ratio > 0.2 ? `${Math.round(ratio * 100)}%` : "pieno"}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <Legend />
    </div>
  );
}

export function MonthView({ spaces, date, freeMinutes, onSelectDay }) {
  const cursor = parseISODate(date);
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const leading = (first.getDay() + 6) % 7;
  const cells = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => toISODate(new Date(cursor.getFullYear(), cursor.getMonth(), i + 1))),
  ];

  return (
    <div>
      <p className="mb-3 font-display text-lg capitalize">{monthLabel(cursor)}</p>
      <div className="grid grid-cols-7 gap-1.5">
        {DAY_LABELS.map((label) => (
          <div key={label} className="pb-1 text-center text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {label}
          </div>
        ))}
        {cells.map((day, index) => {
          if (!day) return <div key={`empty-${index}`} />;
          const freeSpaces = spaces.filter((space) => freeMinutes(space, day) > 0).length;
          const ratio = spaces.length ? freeSpaces / spaces.length : 0;
          return (
            <button
              key={day}
              type="button"
              onClick={() => onSelectDay(day)}
              className="group relative flex aspect-square flex-col items-center justify-center rounded-xl border bg-card p-1 transition-colors hover:border-foreground/25"
            >
              <span className="text-sm font-medium">{parseISODate(day).getDate()}</span>
              <span
                className={cn(
                  "mt-1 h-1.5 w-6 rounded-full",
                  ratio > 0.99 ? "bg-sage" : ratio > 0 ? "bg-amber-400" : "bg-border",
                )}
              />
              <span className="mt-0.5 hidden text-[9px] text-muted-foreground sm:block">
                {freeSpaces}/{spaces.length}
              </span>
            </button>
          );
        })}
      </div>
      <Legend />
    </div>
  );
}

function Legend() {
  return (
    <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t pt-3 text-[11px] text-muted-foreground">
      <span className="flex items-center gap-1.5"><span className="h-2 w-4 rounded bg-sage/80" /> Prenotato</span>
      <span className="flex items-center gap-1.5"><span className="h-2 w-4 rounded bg-amber-400/80" /> In attesa</span>
      <span className="flex items-center gap-1.5"><span className="h-2 w-4 rounded bg-clay/50" /> Bloccato</span>
      <span className="flex items-center gap-1.5"><span className="h-2 w-4 rounded bg-secondary" /> Libero</span>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
      Nessuno spazio corrisponde ai filtri selezionati.
    </div>
  );
}

export { unionMinutes, startOfWeek, blockApplies, blockOnDay };
export { formatDateShort, minutesToTime };