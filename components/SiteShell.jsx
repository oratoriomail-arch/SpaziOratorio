import { Link, useNavigate } from "@tanstack/react-router";
import { CalendarDays, LayoutGrid, LogOut, Menu, ShieldCheck, UserRound } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import RequirePasswordChange from "@/components/account/RequirePasswordChange";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const NAV = [
  { label: "Spazi", to: "/", icon: LayoutGrid },
  { label: "Calendario", to: "/calendario", icon: CalendarDays },
  { label: "Le mie prenotazioni", to: "/prenotazioni", icon: UserRound },
];

export function Logo({ className }) {
  return (
    <Link to="/" className={cn("group flex items-center gap-2.5", className)}>
      <span className="flex h-9 w-9 items-center justify-center rounded-[0.7rem] bg-primary text-primary-foreground transition-transform group-hover:-rotate-3">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
          <path d="M5 20V11.2C5 7.4 8.1 5 12 5s7 2.4 7 6.2V20" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M9.5 20v-4.2a2.5 2.5 0 0 1 5 0V20" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </span>
      <span className="leading-none">
        <span className="block font-display text-[19px] font-semibold tracking-tight">Oratorio</span>
        <span className="block text-xs font-medium text-muted-foreground">Spazi</span>
      </span>
    </Link>
  );
}

function NavLinks({ onNavigate }) {
  return (
    <nav className="flex flex-col gap-1 md:flex-row md:items-center md:gap-1">
      {NAV.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          onClick={onNavigate}
          className="flex items-center gap-2.5 rounded-full px-3.5 py-2 text-sm font-medium text-foreground/70 transition-colors hover:bg-secondary hover:text-foreground data-[status=active]:bg-secondary data-[status=active]:text-foreground md:gap-2"
          activeOptions={{ exact: item.to === "/" }}
        >
          <item.icon className="h-4 w-4 md:hidden" />
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

function AccountMenu() {
  const { user, isAuthenticated, isLoadingAuth, logout } = useAuth();
  const navigate = useNavigate();

  if (isLoadingAuth) return <div className="h-9 w-24 animate-pulse rounded-full bg-secondary" />;

  if (!isAuthenticated) {
    return (
      <Button asChild size="sm" className="rounded-full px-5">
        <Link to="/login">Accedi</Link>
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <Link
        to="/admin"
        className="hidden items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-foreground/70 transition-colors hover:bg-secondary hover:text-foreground sm:flex"
      >
        <ShieldCheck className="h-4 w-4" />
        Area admin
      </Link>
      <Link
        to="/profilo"
        className="flex items-center gap-2 rounded-full border bg-card px-2.5 py-1.5 text-sm font-medium transition-colors hover:bg-secondary"
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-sage-soft text-[11px] font-semibold text-sage">
          {(user?.full_name || user?.email || "?").slice(0, 1).toUpperCase()}
        </span>
        <span className="hidden max-w-[120px] truncate sm:block">{user?.full_name || "Profilo"}</span>
      </Link>
      <button
        type="button"
        onClick={() => logout()}
        aria-label="Esci"
        className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
      >
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  );
}

export default function SiteShell({ children }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Logo />
          <div className="hidden md:block">
            <NavLinks />
          </div>
          <div className="flex items-center gap-2">
            <AccountMenu />
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-full md:hidden" aria-label="Apri menu">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[280px] pt-14">
                <NavLinks onNavigate={() => setOpen(false)} />
                <div className="mt-6 space-y-1 border-t pt-4">
                  <Link to="/prenotazioni" onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2 text-sm">
                    Le mie prenotazioni
                  </Link>
                  <Link to="/admin" onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2 text-sm">
                    Area admin
                  </Link>
                  <Link to="/profilo" onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2 text-sm">
                    Profilo
                  </Link>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>
      <RequirePasswordChange />

      <footer className="mt-20 border-t bg-sand/60">
        <div className="container-page flex flex-col gap-6 py-10 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <Logo />
            <p className="max-w-xs text-sm text-muted-foreground">
              Gli spazi della comunità, prenotabili in un minuto.
            </p>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <Link to="/" className="hover:text-foreground">Spazi</Link>
            <Link to="/calendario" className="hover:text-foreground">Calendario</Link>
            <Link to="/prenotazioni" className="hover:text-foreground">Prenotazioni</Link>
            <Link to="/login" className="hover:text-foreground">Accedi</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}