import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { adminContext } from "@/lib/api/admin";
import { deleteSpace, saveSpace } from "@/lib/api/catalog";
import SpaceFormDialog from "@/components/admin/SpaceFormDialog";
import { Image } from "@/components/ui/image";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { euro } from "@/lib/format";

export const Route = createFileRoute("/_authed/admin/spazi")({
  ssr: false,
  component: AdminSpacesPage,
});

function AdminSpacesPage() {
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

  const categories = data?.categories || [];
  const spaces = data?.allSpaces || [];
  const categoryName = Object.fromEntries(categories.map((c) => [c.id, c.name]));

  const toggleActive = async (space, active) => {
    try {
      await saveSpace({ data: { ...space, active } });
      toast.success(active ? "Spazio attivato" : "Spazio disattivato");
      await refetch();
    } catch (error) {
      toast.error(error?.message || "Operazione non riuscita");
    }
  };

  const remove = async (space) => {
    try {
      await deleteSpace({ data: { id: space.id } });
      toast.success("Spazio eliminato");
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
          <h1 className="mt-1 font-display text-3xl sm:text-4xl">Spazi</h1>
        </div>
        <Button className="rounded-full" onClick={() => { setEditing(null); setOpen(true); }}>
          <Plus className="mr-2 h-4 w-4" /> Nuovo spazio
        </Button>
      </div>

      {spaces.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          Nessuno spazio: creane uno per iniziare.
        </p>
      ) : (
        <div className="space-y-2">
          {spaces.map((space) => (
            <div key={space.id} className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3">
              <div className="h-14 w-16 shrink-0 overflow-hidden rounded-lg bg-secondary">
                {space.image_url ? (
                  <Image src={space.image_url} alt={space.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-muted-foreground">—</div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{space.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {categoryName[space.category_id] || "Senza categoria"} · {space.capacity} posti ·{" "}
                  {Number(space.rate_hour) > 0 ? `${euro(space.rate_hour)}/ora` : "gratuito"} ·{" "}
                  {space.auto_approve ? "auto-approvazione" : "approvazione manuale"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={space.active !== false} onCheckedChange={(value) => toggleActive(space, value)} />
                <Button variant="ghost" size="icon" className="rounded-full" onClick={() => { setEditing(space); setOpen(true); }}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="rounded-full text-muted-foreground hover:text-destructive"
                  onClick={() => remove(space)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <SpaceFormDialog
        space={editing}
        categories={categories}
        open={open}
        onOpenChange={setOpen}
        onSaved={refetch}
      />
    </div>
  );
}