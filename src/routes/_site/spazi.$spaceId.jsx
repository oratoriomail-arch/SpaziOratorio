import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, Check, Clock, Info, Users } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { getSpacePublic } from "@/lib/api/catalog";
import BookingForm from "@/components/booking/BookingForm";
import { Image } from "@/components/ui/image";
import { Button } from "@/components/ui/button";
import { euro } from "@/lib/format";

export const Route = createFileRoute("/_site/spazi/$spaceId")({
  loader: async ({ params }) => {
    const data = await getSpacePublic({ data: { spaceId: params.spaceId } });
    if (!data) throw notFound();
    return data;
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.space?.name || "Spazio"} · Oratorio` },
      { name: "description", content: loaderData?.space?.description?.slice(0, 155) || "Dettagli e prenotazione dello spazio." },
    ],
  }),
  component: SpacePage,
});

function SpacePage() {
  const { space, category, extras } = Route.useLoaderData();
  const navigate = useNavigate();
  const [booked, setBooked] = useState(false);

  return (
    <div className="container-page py-8 sm:py-12">
      <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="h-4 w-4" />
        Tutti gli spazi
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-8">
          <div className="overflow-hidden rounded-[1.5rem] border bg-secondary">
            {space.image_url ? (
              <Image src={space.image_url} alt={space.name} className="aspect-[16/10] w-full object-cover" />
            ) : (
              <div className="flex aspect-[16/10] items-center justify-center font-display text-5xl text-muted-foreground/40">
                {space.name?.slice(0, 1)}
              </div>
            )}
          </div>

          <div>
            {category && (
              <span className="rounded-full bg-sage-soft px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-sage">
                {category.name}
              </span>
            )}
            <h1 className="mt-3 font-display text-4xl leading-tight sm:text-5xl">{space.name}</h1>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5"><Users className="h-4 w-4" /> Fino a {space.capacity} persone</span>
              <span className="flex items-center gap-1.5"><Clock className="h-4 w-4" /> {space.opening_time} – {space.closing_time}</span>
            </div>
            {space.description && (
              <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">{space.description}</p>
            )}
          </div>

          {(space.amenities || []).length > 0 && (
            <div>
              <h2 className="font-display text-xl">Dotazioni</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {space.amenities.map((item) => (
                  <span key={item} className="flex items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 text-sm">
                    <Check className="h-3.5 w-3.5 text-sage" />
                    {item}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { label: "A ora", value: space.rate_hour },
              { label: "Mezza giornata", value: space.rate_half_day },
              { label: "Giornata intera", value: space.rate_full_day },
            ].map((rate) => (
              <div key={rate.label} className="rounded-2xl border bg-card p-4">
                <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">{rate.label}</p>
                <p className="mt-1 font-display text-2xl">
                  {Number(rate.value) > 0 ? euro(rate.value) : "Gratis"}
                </p>
              </div>
            ))}
          </div>

          {space.rules && (
            <div className="rounded-2xl border bg-sand/50 p-5">
              <h2 className="flex items-center gap-2 font-display text-xl">
                <Info className="h-4 w-4 text-clay" />
                Regolamento dello spazio
              </h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{space.rules}</p>
            </div>
          )}

          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            <div className="rounded-xl border bg-card p-3">
              <dt className="text-xs text-muted-foreground">Preavviso minimo</dt>
              <dd className="mt-0.5 font-medium">{space.min_advance_days || 0} giorni</dd>
            </div>
            <div className="rounded-xl border bg-card p-3">
              <dt className="text-xs text-muted-foreground">Annullamento</dt>
              <dd className="mt-0.5 font-medium">fino a {space.min_cancel_days || 0} giorni prima</dd>
            </div>
            <div className="rounded-xl border bg-card p-3">
              <dt className="text-xs text-muted-foreground">Conferma</dt>
              <dd className="mt-0.5 font-medium">{space.auto_approve ? "Automatica" : "Dal responsabile"}</dd>
            </div>
          </dl>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-[1.5rem] border bg-card p-5 shadow-[0_18px_50px_-40px_rgba(20,30,25,0.5)] sm:p-6">
            <h2 className="font-display text-2xl">Prenota</h2>
            <p className="mt-1 text-sm text-muted-foreground">Scegli quando ti serve: il totale è sempre visibile prima della conferma.</p>
            <div className="mt-5">
              {booked ? (
                <div className="space-y-4 rounded-xl bg-sage-soft p-4 text-sm text-sage">
                  <p className="flex items-center gap-2 font-medium">
                    <Check className="h-4 w-4" /> Richiesta inviata
                  </p>
                  <p>Trovi il riepilogo in “Le mie prenotazioni”. Ti abbiamo inviato un'email con i dettagli.</p>
                  <Button className="rounded-full" size="sm" onClick={() => navigate({ to: "/prenotazioni" })}>
                    Vai alle prenotazioni
                  </Button>
                </div>
              ) : (
                <BookingForm
                  space={space}
                  extras={extras}
                  onDone={() => {
                    setBooked(true);
                    toast.success("Richiesta di prenotazione inviata");
                  }}
                />
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}