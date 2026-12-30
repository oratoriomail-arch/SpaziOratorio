import { Link, useNavigate } from "@tanstack/react-router";
import {
  CalendarDays,
  CalendarOff,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Shapes,
  Tag,
  Users,
  UserCog,
} from "lucide-react";
import { useState } from "react";
import { Logo } from "@/components/SiteShell";
import { useAuth } from "@/lib/AuthContext";
import { useProfile } from "@/hooks/useProfile";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export const ADMIN_NAV = [
  { to: "/admin", label: "Panoramica", icon: LayoutDashboard, exact: true },
  { to: "/admin/prenotazioni", label: "Prenotazioni", icon: CalendarDays },
  { to: "/admin/blocchi", label: "Blocchi date", icon: CalendarOff },
  { to: "/admin/spazi", label: "Spazi", icon: Shapes, permission: "can_edit" },
  { to: "/admin/categorie", label: "Categorie", icon: Tag, permission: "can_edit" },
  { to: "/admin/extra", label: "Extra", icon: Package, permission: "can_edit" },
  { to: "/admin/utenti", label: "Utenti", icon: Users },
  { to: "/admin/gruppi", label: "Gruppi e sconti", icon: Users, permission: "can_edit" },
  { to: "/admin/team", label: "Admin e ruoli", icon: UserCog, superAdmin: true },
];

function NavList({ permissions, isSuperAdmin, onNavigate }) {
  return (
    <nav className="space-y-1">
      {ADMIN_NAV.filter((item) => {
        if (item.superAdmin) return isSuperAdmin;
        if (item.permission) return isSuperAdmin || permissions?.[item.permission];
        return true;
      }).map((item) => (
        <Link
          key={item.to}
          to={item.to}
          onClick={onNavigate}
          activeOptions={{ exact: item.exact }}
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-foreground/70 transition-colors hover:bg-secondary hover:text-foreground data-[status=active]:bg-secondary data-[status=active]:font-semibold data-[status=active]:text-foreground"
        >
          <item.icon className="h-4 w-4" />
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export default function AdminShell({ children }) {
  const { profile } = useProfile();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const isSuperAdmin = profile?.app_role === "super_admin";
  const permissions = profile?.role || {};

  return (
    <div className="min-h-screen bg-background lg:flex">
      <aside className="hidden w-64 shrink-0 border-r bg-card/60 p-5 lg:flex lg:flex-col">
        <Logo />
        <p className="mt-6 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Amministrazione</p>
        <div className="mt-2 flex-1">
          <NavList permissions={permissions} isSuperAdmin={isSuperAdmin} />
        </div>
        <div className="space-y-2 border-t pt-4">
          <div className="rounded-xl bg-sand/60 px-3 py-2">
            <p className="truncate text-sm font-medium">{profile?.full_name}</p>
            <p className="truncate text-[11px] text-muted-foreground">
              {isSuperAdmin ? "Super amministratore" : profile?.role?.name || "Amministratore"}
            </p>
          </div>
          <Button variant="ghost" size="sm" className="w-full justify-start rounded-lg text-muted-foreground" onClick={() => navigate({ to: "/" })}>
            Torna al sito
          </Button>
          <Button variant="ghost" size="sm" className="w-full justify-start rounded-lg text-muted-foreground" onClick={() => logout()}>
            <LogOut className="mr-2 h-4 w-4" /> Esci
          </Button>
        </div>
      </aside>

      <div className="flex-1">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b bg-background/90 px-4 backdrop-blur lg:hidden">
          <Logo />
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-full" aria-label="Menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[280px] pt-14">
              <NavList permissions={permissions} isSuperAdmin={isSuperAdmin} onNavigate={() => setOpen(false)} />
              <div className="mt-6 border-t pt-4">
                <Button variant="ghost" size="sm" className="w-full justify-start" onClick={() => navigate({ to: "/" })}>
                  Torna al sito
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </header>

        <main className={cn("px-4 py-6 sm:px-8 sm:py-10")}>{children}</main>
      </div>
    </div>
  );
}