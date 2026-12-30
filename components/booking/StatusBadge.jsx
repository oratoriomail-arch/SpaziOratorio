import { cn } from "@/lib/utils";
import { PAYMENT_LABELS, STATUS_LABELS, paymentTone, statusTone } from "@/lib/format";

export default function StatusBadge({ status, payment = false, className }) {
  const labels = payment ? PAYMENT_LABELS : STATUS_LABELS;
  const tones = payment ? paymentTone : statusTone;
  const key = status || (payment ? "unpaid" : "pending");
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
        tones[key] || "bg-secondary text-muted-foreground border-border",
        className,
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {labels[key] || key}
    </span>
  );
}