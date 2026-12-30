import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ChangePasswordForm({ user, onDone, submitLabel = "Aggiorna password" }) {
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const update = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (form.next.length < 8) return setError("La nuova password deve avere almeno 8 caratteri");
    if (form.next !== form.confirm) return setError("Le due nuove password non coincidono");
    setSaving(true);
    try {
      await base44.auth.changePassword({
        userId: user.id,
        currentPassword: form.current,
        newPassword: form.next,
      });
      setForm({ current: "", next: "", confirm: "" });
      await onDone?.();
    } catch (err) {
      setError(err?.data?.message || err?.message || "Non è stato possibile aggiornare la password");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="current-password">Password attuale</Label>
        <Input id="current-password" type="password" autoComplete="current-password" value={form.current} onChange={update("current")} required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="new-password">Nuova password</Label>
          <Input id="new-password" type="password" autoComplete="new-password" value={form.next} onChange={update("next")} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm-password">Conferma password</Label>
          <Input id="confirm-password" type="password" autoComplete="new-password" value={form.confirm} onChange={update("confirm")} required />
        </div>
      </div>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <Button type="submit" disabled={saving} className="rounded-full">
        {saving ? "Aggiornamento…" : submitLabel}
      </Button>
    </form>
  );
}