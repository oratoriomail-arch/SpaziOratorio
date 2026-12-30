import { createFileRoute, Link } from "@tanstack/react-router";
import { KeyRound, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "sonner";
import SiteShell from "@/components/SiteShell";
import ChangePasswordForm from "@/components/account/ChangePasswordForm";
import RequirePasswordChange from "@/components/account/RequirePasswordChange";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";
import { useProfile } from "@/hooks/useProfile";

export const Route = createFileRoute("/_authed/profilo")({
  ssr: false,
  head: () => ({ meta: [{ title: "Profilo · Oratorio" }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user } = useAuth();
  const { profile } = useProfile();

  const roleLabel =
    profile?.app_role === "super_admin"
      ? "Super amministratore"
      : profile?.app_role === "admin"
        ? `Amministratore${profile?.role?.name ? ` · ${profile.role.name}` : ""}`
        : "Utente";

  return (
    <SiteShell>
      <div className="container-page max-w-3xl py-10 sm:py-14">
        <p className="eyebrow">Account</p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl">Il tuo profilo</h1>

        <div className="mt-8 space-y-5">
          <div className="rounded-2xl border bg-card p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sage-soft text-sage">
                <UserRound className="h-5 w-5" />
              </span>
              <div>
                <p className="font-display text-lg">{user?.full_name || "Utente"}</p>
                <p className="text-sm text-muted-foreground">{user?.email}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-secondary px-3 py-1 font-medium">{roleLabel}</span>
              {profile?.app_role !== "user" && (
                <Button asChild size="sm" variant="outline" className="h-7 rounded-full px-3 text-xs">
                  <Link to="/admin">
                    <ShieldCheck className="mr-1.5 h-3 w-3" /> Area admin
                  </Link>
                </Button>
              )}
            </div>
          </div>

          <div className="rounded-2xl border bg-card p-5">
            <h2 className="flex items-center gap-2 font-display text-xl">
              <KeyRound className="h-4 w-4 text-clay" />
              Modifica password
            </h2>
            <p className="mt-1 mb-4 text-sm text-muted-foreground">
              Inserisci la password attuale per sceglierne una nuova.
            </p>
            <ChangePasswordForm
              user={user}
              onDone={() => toast.success("Password aggiornata")}
            />
          </div>

          <p className="text-xs text-muted-foreground">
            Hai dimenticato la password? <Link to="/forgot-password" className="underline">Recuperala via email</Link>.
          </p>
        </div>
      </div>
      <RequirePasswordChange />
    </SiteShell>
  );
}