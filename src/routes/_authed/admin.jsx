import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { Loader2, ShieldAlert } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import RequirePasswordChange from "@/components/account/RequirePasswordChange";
import { Button } from "@/components/ui/button";
import { useProfile } from "@/hooks/useProfile";

export const Route = createFileRoute("/_authed/admin")({
  ssr: false,
  head: () => ({ meta: [{ title: "Area admin · Oratorio" }] }),
  component: AdminLayout,
});

function AdminLayout() {
  const { profile, isLoading } = useProfile();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Caricamento area admin…
      </div>
    );
  }

  if (!profile || profile.app_role === "user") {
    return (
      <div className="flex min-h-screen items-center justify-center px-6">
        <div className="max-w-md rounded-2xl border bg-card p-8 text-center">
          <ShieldAlert className="mx-auto h-8 w-8 text-clay" />
          <h1 className="mt-4 font-display text-2xl">Area riservata</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Questo spazio è accessibile solo agli amministratori. Se pensi di dover avere accesso, chiedi al
            super amministratore di assegnarti un ruolo.
          </p>
          <Button asChild className="mt-6 rounded-full">
            <Link to="/">Torna alla home</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <AdminShell>
      <Outlet />
      <RequirePasswordChange />
    </AdminShell>
  );
}