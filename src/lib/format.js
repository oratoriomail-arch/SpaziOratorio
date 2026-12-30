export const euro = (value) =>
  new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(Number(value) || 0);

export const formatMoney = euro;

export const parseMoney = (value) => {
  const n = Number(String(value ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

export const toISODate = (date) => {
  const d = new Date(date);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
};

export const todayISO = () => toISODate(new Date());

export const parseISODate = (iso) => {
  if (!iso) return new Date();
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

const DAYS = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
const MONTHS = [
  "gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno",
  "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre",
];

export const formatDateLong = (iso) => {
  const d = parseISODate(iso);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

export const formatDateShort = (iso) => {
  const d = parseISODate(iso);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
};

export const monthLabel = (date) => {
  const d = new Date(date);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

export const addDays = (iso, days) => {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
};

export const diffDays = (a, b) => {
  const d1 = parseISODate(a);
  const d2 = parseISODate(b);
  return Math.round((d1 - d2) / 86400000);
};

export const timeToMinutes = (t) => {
  if (!t) return 0;
  const [h, m] = String(t).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

export const minutesToTime = (m) => {
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
};

export const hoursBetween = (start, end) =>
  Math.max(0, (timeToMinutes(end) - timeToMinutes(start)) / 60);

export const STATUS_LABELS = {
  pending: "In attesa",
  approved: "Approvata",
  rejected: "Rifiutata",
  cancelled: "Annullata",
};

export const PAYMENT_LABELS = {
  unpaid: "Da pagare",
  paid: "Pagato",
  refunded: "Rimborsato",
};

export const statusTone = {
  pending: "bg-amber-100 text-amber-800 border-amber-200",
  approved: "bg-sage-soft text-sage border-sage/20",
  rejected: "bg-red-50 text-red-700 border-red-200",
  cancelled: "bg-secondary text-muted-foreground border-border",
};

export const paymentTone = {
  unpaid: "bg-amber-50 text-amber-800 border-amber-200",
  paid: "bg-sage-soft text-sage border-sage/20",
  refunded: "bg-secondary text-muted-foreground border-border",
};