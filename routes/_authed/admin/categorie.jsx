import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { adminContext } from "@/lib/api/admin";
import { deleteCategory, saveCategory } from "@/lib/api/catalog";
import CategoryFormDialog from "@/components/admin/CategoryFormDialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/_authed/admin/categorie")({
  ssr: false,
  component: AdminCategoriesPage,
});

function AdminCategoriesPage() {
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

  const toggleActive = async (category, active) => {
    try {
      await saveCategory({ data: { ...category, active } });
      toast.success(active ? "Categoria attivata" : "Categoria disattivata");
      await refetch();
    } catch (error) {
      toast.error(error?.message || "Operazione non riuscita");
    }
  };

  const remove = async (category) => {
    try {
      await deleteCategory({ data: { id: category.id } });
      toast.success("Categoria eliminata");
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
          <h1 className="mt-1 font-display text-3xl sm:text-4xl">Categorie</h1>
        </div>
        <Button className="rounded-full" onClick={() => { setEditing(null); setOpen(true); }}>
          <Plus className="mr-2 h-4 w-4" /> Nuova categoria
        </Button>
      </div>

      {categories.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          Nessuna categoria: creane una per organizzare gli spazi.
        </p>
      ) : (
        <div className="space-y-2">
          {categories.map((category) => (
            <div key={category.id} className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{category.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {spaces.filter((s) => s.category_id === category.id).length} spazi
                  {category.description ? ` · ${category.description}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={category.active !== false} onCheckedChange={(value) => toggleActive(category, value)} />
                <Button variant="ghost" size="icon" className="rounded-full" onClick={() => { setEditing(category); setOpen(true); }}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="rounded-full text-muted-foreground hover:text-destructive"
                  onClick={() => remove(category)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <CategoryFormDialog category={editing} open={open} onOpenChange={setOpen} onSaved={refetch} />
    </div>
  );
}