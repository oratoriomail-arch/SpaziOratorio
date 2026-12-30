import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CalendarDays, Check, Info, Loader2, Repeat } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useProfile } from "@/hooks/useProfile";
import { createBookings, quoteBooking } from "@/lib/api/bookings";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { euro, formatDateLong, hoursBetween, minutesToTime, parseISODate, timeToMinutes, todayISO, addDays } from "@/lib/format";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Domenica", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato"];

const timeOptions = (from, to, step = 30) => {
  const out = [];
  for (let m = timeToMinutes(from); m <= timeToMinutes(to); m += step) out.push(minutesToTime(m));
  return out;
};

export default function BookingForm({ space, extras = [], onDone }) {
  const { isAuthenticated, navigateToLogin } = useAuth();
  const { profile } = useProfile();

  const [mode, setMode] = useState("single");
  const [slotType, setSlotType] = useState("hour");
  const [date, setDate] = useState(addDays(todayISO(), Number(space.min_advance_days) || 0));
  const [startTime, setStartTime] = useState(space.opening_time || "09:00");
  const [endTime, setEndTime] = useState(minutesToTime(timeToMinutes(space.opening_time || "09:00") + 120));
  const [halfPeriod, setHalfPeriod] = useState("morning");
  const [weekday, setWeekday] = useState(2);
  const [weeks, setWeeks] = useState(4);
  const [selected, setSelected] = useState({});
  const [extraRequest, setExtraRequest] = useState("");
  const [notes, setNotes] = useState("");
  const [rulesAccepted, setRulesAccepted] = useState(false);
  const [quote, setQuote] = useState(null);
  const [conflicts, setConflicts] = useState([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const open = timeToMinutes(space.opening_time || "08:00");
  const close = timeToMinutes(space.closing_time || "23:00");

  const times = useMemo(() => {
    if (slotType === "full_day") return { start: space.opening_time, end: space.closing_time };
    if (slotType === "half_day") {
      const span = Math.min(240, Math.max(60, close - open));
      return halfPeriod === "morning"
        ? { start: space.opening_time, end: minutesToTime(open + span) }
        : { start: minutesToTime(close - span), end: space.closing_time };
    }
    return { start: startTime, end: endTime };
  }, [slotType, halfPeriod, startTime, endTime, open, close, space.opening_time, space.closing_time]);

  const extrasPayload = useMemo(
    () =>
      Object.entries(selected)
        .filter(([, qty]) => qty > 0)
        .map(([id, qty]) => ({ id, qty })),
    [selected],
  );

  const recurringDates = useMemo(() => {
    if (mode !== "recurring") return [];
    const delta = (weekday - parseISODate(date).getDay() + 7) % 7;
    const first = addDays(date, delta);
    return Array.from({ length: weeks }, (_, i) => addDays(first, i * 7));
  }, [mode, date, weekday, weeks]);

  const dates = mode === "recurring" ? recurringDates : [date];

  const localEstimate = useMemo(() => {
    const hours = hoursBetween(times.start, times.end);
    const base =
      slotType === "full_day"
        ? Number(space.rate_full_day) || (Number(space.rate_hour) || 0) * 8
        : slotType === "half_day"
          ? Number(space.rate_half_day) || (Number(space.rate_hour) || 0) * 4
          : (Number(space.rate_hour) || 0) * hours;
    const extrasTotal = extras.reduce((sum, extra) => sum + (Number(extra.price) || 0) * (selected[extra.id] || 0), 0);
    return { base, extrasTotal, total: base + extrasTotal, hours };
  }, [slotType, times, space, extras, selected]);

  useEffect(() => {
    if (!isAuthenticated) return setQuote(null);
    let alive = true;
    const timer = setTimeout(async () => {
      try {
        const res = await quoteBooking({
          data: {
            spaceId: space.id,
            slotType,
            startTime: times.start,
            endTime: times.end,
            extras: extrasPayload,
          },
        });
        if (alive) setQuote(res);
      } catch {
        if (alive) setQuote(null);
      }
    }, 350);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [isAuthenticated, space.id, slotType, times.start, times.end, JSON.stringify(extrasPayload)]);

  const display = quote?.quote ?? {
    total: localEstimate.total,
    price_base: localEstimate.base,
    price_extras: localEstimate.extrasTotal,
    discount_percent: 0,
    deposit: Number(space.deposit) || 0,
  };

  const submit = async (ignoreConflicts = false) => {
    if (!isAuthenticated) return navigateToLogin();
    if (!rulesAccepted) return setError("Devi accettare il regolamento dello spazio per prenotare");
    setError("");
    setSubmitting(true);
    try {
      const result = await createBookings({
        data: {
          spaceId: space.id,
          dates,
          slotType,
          startTime: times.start,
          endTime: times.end,
          extras: extrasPayload,
          extraRequest,
          notes,
          ignoreConflicts,
        },
      });
      if (result.conflicts?.length) {
        setConflicts(result.conflicts);
        setSubmitting(false);
        return;
      }
      setConflicts([]);
      onDone?.(result);
    } catch (err) {
      setError(err?.message || "Non è stato possibile inviare la richiesta");
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="flex rounded-full bg-secondary p-1 text-sm">
          {[
            { key: "single", label: "Una data", icon: CalendarDays },
            { key: "recurring", label: "Ricorrente", icon: Repeat },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setMode(item.key);
                setConflicts([]);
              }}
              className={cn(
                "flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 font-medium transition-colors",
                mode === item.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <item.icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          ))}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="booking-date">{mode === "recurring" ? "A partire dal" : "Data"}</Label>
          <Input
            id="booking-date"
            type="date"
            min={addDays(todayISO(), Number(space.min_advance_days) || 0)}
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              setConflicts([]);
            }}
          />
        </div>

        {mode === "recurring" && (
          <div className="grid grid-cols-2 gap-3 rounded-xl border bg-sand/40 p-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Ogni</Label>
              <Select value={String(weekday)} onValueChange={(v) => setWeekday(Number(v))}>
                <SelectTrigger className="bg-card"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {WEEKDAYS.map((day, index) => (
                    <SelectItem key={day} value={String(index)}>{day}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Per quante settimane</Label>
              <Select value={String(weeks)} onValueChange={(v) => setWeeks(Number(v))}>
                <SelectTrigger className="bg-card"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 24 }, (_, i) => i + 1).map((n) => (
                    <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="col-span-2 text-xs text-muted-foreground">
              {recurringDates.length} date: dal {formatDateLong(recurringDates[0])} al {formatDateLong(recurringDates[recurringDates.length - 1])}.
            </p>
          </div>
        )}

        <div className="space-y-1.5">
          <Label>Durata</Label>
          <div className="grid grid-cols-3 gap-1.5 rounded-full bg-secondary p-1 text-xs font-medium">
            {[
              { key: "hour", label: "A ore" },
              { key: "half_day", label: "Mezza giornata" },
              { key: "full_day", label: "Giornata" },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setSlotType(item.key)}
                className={cn(
                  "rounded-full px-2 py-2 transition-colors",
                  slotType === item.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {slotType === "hour" && (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Dalle</Label>
              <Select value={startTime} onValueChange={(v) => { setStartTime(v); setConflicts([]); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {timeOptions(space.opening_time || "08:00", minutesToTime(close - 30)).map((t) => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Alle</Label>
              <Select value={endTime} onValueChange={(v) => { setEndTime(v); setConflicts([]); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {timeOptions(minutesToTime(open + 30), space.closing_time || "23:00").map((t) => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        {slotType === "half_day" && (
          <div className="flex rounded-full bg-secondary p-1 text-xs font-medium">
            {[{ key: "morning", label: "Mattina" }, { key: "afternoon", label: "Pomeriggio" }].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setHalfPeriod(item.key)}
                className={cn(
                  "flex-1 rounded-full px-3 py-2 transition-colors",
                  halfPeriod === item.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        <p className="rounded-lg bg-sand/60 px-3 py-2 text-xs text-muted-foreground">
          Orario selezionato: <strong className="text-foreground">{times.start} – {times.end}</strong>
          {space.min_hours ? ` · minimo ${space.min_hours}h` : ""}
          {space.max_hours ? ` · massimo ${space.max_hours}h` : ""}
        </p>
      </div>

      {extras.length > 0 && (
        <div className="space-y-2">
          <Label>Servizi extra</Label>
          <div className="space-y-1.5">
            {extras.map((extra) => (
              <div key={extra.id} className="flex items-center justify-between gap-3 rounded-xl border bg-card px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{extra.name}</p>
                  <p className="text-xs text-muted-foreground">{euro(extra.price)} · {extra.unit || "servizio"}</p>
                </div>
                <Input
                  type="number"
                  min={0}
                  max={20}
                  value={selected[extra.id] || 0}
                  onChange={(event) =>
                    setSelected((prev) => ({ ...prev, [extra.id]: Math.max(0, Math.min(20, Number(event.target.value) || 0)) }))
                  }
                  className="h-9 w-16 text-center"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="extra-request">Richieste particolari</Label>
          <Textarea
            id="extra-request"
            rows={2}
            placeholder="Es. serve il proiettore, tavoli aggiuntivi, apertura anticipata…"
            value={extraRequest}
            onChange={(event) => setExtraRequest(event.target.value)}
          />
          <p className="text-xs text-muted-foreground">Le richieste extra vengono valutate dal responsabile, che può indicare un costo.</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="notes">Note per il responsabile</Label>
          <Textarea id="notes" rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </div>
      </div>

      <div className="rounded-2xl border bg-card p-4">
        <div className="space-y-1.5 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Noleggio</span>
            <span>{euro(display.price_base)}</span>
          </div>
          {display.discount_percent > 0 && (
            <div className="flex justify-between text-sage">
              <span>Sconto gruppo {display.discount_percent}%</span>
              <span>−{euro((display.price_base * display.discount_percent) / 100)}</span>
            </div>
          )}
          {display.price_extras > 0 && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Extra</span>
              <span>{euro(display.price_extras)}</span>
            </div>
          )}
          {display.deposit > 0 && (
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Caparra (in segreteria)</span>
              <span>{euro(display.deposit)}</span>
            </div>
          )}
          <div className="flex items-baseline justify-between border-t pt-2">
            <span className="font-medium">Totale</span>
            <span className="font-display text-2xl">{euro(display.total)}</span>
          </div>
          {mode === "recurring" && (
            <p className="text-xs text-muted-foreground">
              Totale per ciascuna delle {dates.length} date selezionate.
            </p>
          )}
        </div>
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-xl border bg-sand/40 p-3">
        <Checkbox checked={rulesAccepted} onCheckedChange={(v) => setRulesAccepted(!!v)} className="mt-0.5" />
        <span className="text-xs leading-relaxed text-muted-foreground">
          Ho letto e accetto il <strong className="text-foreground">regolamento dello spazio</strong> e le condizioni di utilizzo.
        </span>
      </label>

      {conflicts.length > 0 && (
        <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4" />
            {conflicts.length} {conflicts.length === 1 ? "data non è disponibile" : "date non sono disponibili"}
          </p>
          <ul className="space-y-1 text-xs">
            {conflicts.map((conflict) => (
              <li key={conflict.date}>
                <strong>{formatDateLong(conflict.date)}</strong> — {conflict.reason}
              </li>
            ))}
          </ul>
          {dates.length > conflicts.length && (
            <Button size="sm" className="rounded-full" disabled={submitting} onClick={() => submit(true)}>
              {submitting ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Check className="mr-2 h-3.5 w-3.5" />}
              Prenota solo le {dates.length - conflicts.length} date libere
            </Button>
          )}
        </div>
      )}

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {!isAuthenticated && (
        <p className="flex items-start gap-2 rounded-lg bg-secondary px-3 py-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Accedi o registrati per completare la prenotazione.
        </p>
      )}

      <Button className="w-full rounded-full" size="lg" disabled={submitting} onClick={() => submit(false)}>
        {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
        {isAuthenticated ? "Invia richiesta di prenotazione" : "Accedi per prenotare"}
      </Button>

      <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
        {space.auto_approve
          ? "Questo spazio conferma automaticamente la prenotazione."
          : "La richiesta sarà confermata dal responsabile dello spazio."}{" "}
        Puoi annullare fino a {space.min_cancel_days || 0} giorni prima.
      </p>
    </div>
  );
}