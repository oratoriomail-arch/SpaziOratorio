import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, Check, Clock, KeyRound, Users } from "lucide-react";
import { useMemo, useState } from "react";
import SpaceCard from "@/components/booking/SpaceCard";
import { Button } from "@/components/ui/button";
import { listCatalog } from "@/lib/api/catalog";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_site/")({
  loader: () => listCatalog(),
  head: () => ({
    meta: [
      { title: "Oratorio · Prenota gli spazi della comunità" },
      {
        name: "description",
        content: "Sale, aule e campi dell'oratorio: consulta la disponibilità e prenota in pochi passaggi.",
      },
    ],
  }),
  component: HomePage,
});

const STEPS = [
  {
    icon: CalendarDays,
    title: "Scegli data e orario",
    text: "Il calendario mostra in tempo reale cosa è libero: nessun doppio uso della stessa sala.",
  },
  {
    icon: KeyRound,
    title: "Invia la richiesta",
    text: "Alcuni spazi si approvano da soli, altri passano dal responsabile della struttura.",
  },
  {
    icon: Check,
    title: "Ricevi la conferma",
    text: "Ti arriva un'email con riepilogo, totale e stato del pagamento: sempre consultabile.",
  },
];

function HomePage() {
  const { categories, spaces } = Route.useLoaderData();
  const [active, setActive] = useState("all");

  const categoryName = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c.name])),
    [categories],
  );

  const enriched = useMemo(
    () =>
      spaces.map((space) => ({
        ...space,
        category: categoryName[space.category_id] || "",
      })),
    [spaces, categoryName],
  );

  const visible = active === "all" ? enriched : enriched.filter((s) => s.category_id === active);
  const usedCategories = categories.filter((c) => spaces.some((s) => s.category_id === c.id));

  return (
    <>
      <section className="bg-primary text-primary-foreground">
        <div className="container-page py-12 sm:py-20">
          <h1 className="max-w-3xl font-display text-4xl font-bold leading-[1.05] sm:text-6xl">
            Prenota una sala o un campo dell’oratorio
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed opacity-90 sm:text-lg">
            Guarda quando è libero, scegli l’orario e invia la richiesta.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="bg-accent font-semibold text-accent-foreground hover:bg-accent/90">
              <Link to="/calendario">
                <CalendarDays className="mr-2 h-4 w-4" />
                Vedi il calendario
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-current bg-transparent hover:bg-white/10 hover:text-current">
              <Link to="/prenotazioni">Le mie prenotazioni</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="container-page py-12 sm:py-16">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl">Scegli il tuo spazio</h2>
          </div>
          <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:px-0">
            <button
              type="button"
              onClick={() => setActive("all")}
              className={cn(
                "shrink-0 rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                active === "all"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card text-foreground/70 hover:border-foreground/25 hover:text-foreground",
              )}
            >
              Tutti
            </button>
            {usedCategories.map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => setActive(category.id)}
                className={cn(
                  "shrink-0 rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                  active === category.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-card text-foreground/70 hover:border-foreground/25 hover:text-foreground",
                )}
              >
                {category.name}
              </button>
            ))}
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="mt-7 rounded-2xl border border-dashed p-12 text-center text-sm text-muted-foreground">
            Nessuno spazio disponibile in questa categoria.
          </div>
        ) : (
          <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((space) => (
              <SpaceCard key={space.id} space={space} />
            ))}
          </div>
        )}
      </section>

      <section className="border-y bg-card/60">
        <div className="container-page grid gap-8 py-14 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <div key={step.title}>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-sage-soft text-sage">
                <step.icon className="h-5 w-5" />
              </div>
              <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Passo {i + 1}
              </p>
              <h3 className="mt-1.5 font-display text-xl">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="container-page py-14">
        <div className="overflow-hidden rounded-[1.5rem] bg-primary px-6 py-10 text-primary-foreground sm:px-12 sm:py-14">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-xl">
              <h2 className="font-display text-3xl leading-tight sm:text-4xl">Sei un responsabile?</h2>
              <p className="mt-3 text-sm leading-relaxed text-primary-foreground/70">
                Approva le richieste, blocca le date, gestisci tariffe ed extra. Ogni amministratore vede
                solo gli spazi che gli sono stati assegnati.
              </p>
            </div>
            <Button asChild size="lg" className="shrink-0 rounded-full bg-primary-foreground px-6 text-primary hover:bg-primary-foreground/90">
              <Link to="/admin">
                Area admin
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
          <div className="mt-8 flex flex-wrap gap-x-8 gap-y-3 border-t border-primary-foreground/15 pt-6 text-xs text-primary-foreground/60">
            <span className="flex items-center gap-2"><Users className="h-3.5 w-3.5" /> Gruppi parrocchiali</span>
            <span className="flex items-center gap-2"><Users className="h-3.5 w-3.5" /> Famiglie e privati</span>
            <span className="flex items-center gap-2"><Users className="h-3.5 w-3.5" /> Associazioni del territorio</span>
            <span className="flex items-center gap-2"><Clock className="h-3.5 w-3.5" /> Conferma entro 24 ore</span>
          </div>
        </div>
      </section>
    </>
  );
}