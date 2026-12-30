import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { adminContext } from "@/lib/api/admin";
import { deleteExtra } from "@/lib/api/catalog";
import ExtraFormDialog from "@/components/admin/ExtraFormDialog";
import { Button } from "@/components/ui/button";
import { euro } from "@/lib/format";

export const Route = createFileRoute("/_authed/admin/extra")({
  ssr: false,
  component: AdminExtrasPage,
});

function AdminExtrasPage() {
  const { data, isLoading, refetch } = useQuery({ queryKey: ["admin-context"], queryFn: () => adminContext() });
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Caricamento…
      </div>
    );
  }

  const extras = data?.extras || [];

  const remove = async (extra) => {
    try {
      await deleteExtra({ data: { id: extra.id } });
      toast.success("Extra eliminato");
      await refetch();
    } catch (error) {
      toast.error(error?.message || "Eliminazione non riuscita");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Catalogo</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl">Servizi extra</h1>
          <p className="mt-1 text-sm text-muted-foreground">Proiettore, sedie, pulizie: voci selezionabili in fase di prenotazione.</p>
        </div>
        <Button className="rounded-full" onClick={() => { setEditing(null); setOpen(true); }}>
          <Plus className="mr-2 h-4 w-4" /> Nuovo extra
        </Button>
      </div>

      {extras.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          Nessun extra a catalogo.
        </p>
      ) : (
        <div className="space-y-2">
          {extras.map((extra) => (
            <div key={extra.id} className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {extra.name}
                  {extra.active === false && <span className="ml-2 text-xs text-muted-foreground">(disattivato)</span>}
                </p>
                {extra.description && <p className="truncate text-xs text-muted-foreground">{extra.description}</p>}
              </div>
              <span className="text-sm font-medium">{euro(extra.price)} <span className="text-xs text-muted-foreground">/ {extra.unit || "servizio"}</span></span>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" className="rounded-full" onClick={() => { setEditing(extra); setOpen(true); }}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" className="rounded-full text-muted-foreground hover:text-destructive" onClick={() => remove(extra)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ExtraFormDialog extra={editing} open={open} onOpenChange={setOpen} onSaved={refetch} />
    </div>
  );
}