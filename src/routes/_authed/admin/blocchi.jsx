import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { CalendarOff, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { adminContext } from "@/lib/api/admin";
import { deleteBlock, listBlocks } from "@/lib/api/blocks";
import BlockDialog from "@/components/admin/BlockDialog";
import { Button } from "@/components/ui/button";
import { formatDateShort } from "@/lib/format";

export const Route = createFileRoute("/_authed/admin/blocchi")({
  ssr: false,
  component: AdminBlocksPage,
});

function AdminBlocksPage() {
  const context = useQuery({ queryKey: ["admin-context"], queryFn: () => adminContext() });
  const blocks = useQuery({ queryKey: ["admin-blocks"], queryFn: () => listBlocks() });
  const [open, setOpen] = useState(false);

  const categories = context.data?.categories || [];
  const spaces = context.data?.spaces || [];
  const categoryName = Object.fromEntries(categories.map((c) => [c.id, c.name]));

  const remove = async (block) => {
    try {
      await deleteBlock({ data: { id: block.id } });
      toast.success("Blocco rimosso");
      await blocks.refetch();
    } catch (error) {
      toast.error(error?.message || "Rimozione non riuscita");
    }
  };

  const scopeLabel = (block) => {
    if (block.scope === "all") return "Tutti gli spazi";
    if (block.scope === "category") return categoryName[block.category_id] || "Categoria";
    return `${(block.space_ids || []).length} spazi`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Disponibilità</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl">Blocchi date</h1>
          <p className="mt-1 text-sm text-muted-foreground">Blocca tutti gli spazi, una categoria o spazi singoli, con un motivo.</p>
        </div>
        <Button className="rounded-full" onClick={() => setOpen(true)}>
          <Plus className="mr-2 h-4 w-4" /> Nuovo blocco
        </Button>
      </div>

      {blocks.isLoading ? (
        <div className="flex h-40 items-center justify-center text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Caricamento…
        </div>
      ) : (blocks.data || []).length === 0 ? (
        <p className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          Nessun blocco attivo.
        </p>
      ) : (
        <div className="space-y-2">
          {blocks.data.map((block) => (
            <div key={block.id} className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-clay-soft text-clay">
                <CalendarOff className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {formatDateShort(block.date_start)}
                  {block.date_end !== block.date_start ? ` → ${formatDateShort(block.date_end)}` : ""}
                  {" · "}
                  {block.all_day ? "tutta la giornata" : `${block.start_time}–${block.end_time}`}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {scopeLabel(block)}
                  {block.reason ? ` · ${block.reason}` : ""}
                  {block.created_by_name ? ` · ${block.created_by_name}` : ""}
                </p>
              </div>
              <Button variant="ghost" size="icon" className="rounded-full text-muted-foreground hover:text-destructive" onClick={() => remove(block)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}

      <BlockDialog
        open={open}
        onOpenChange={setOpen}
        spaces={spaces}
        categories={categories}
        onSaved={() => {
          blocks.refetch();
          context.refetch();
        }}
      />
    </div>
  );
}