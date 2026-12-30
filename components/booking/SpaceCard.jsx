import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Users } from "lucide-react";
import { Image } from "@/components/ui/image";
import { formatMoney } from "@/lib/format";

export default function SpaceCard({ space }) {
  return (
    <Link
      to="/spazi/$spaceId"
      params={{ spaceId: space.id }}
      className="group flex flex-col overflow-hidden rounded-xl border bg-card transition-colors hover:border-primary"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-secondary">
        {space.image_url ? (
          <Image
            src={space.image_url}
            alt={space.name}
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-3xl font-display text-muted-foreground/40">
            {space.name?.slice(0, 1)}
          </div>
        )}
        {space.category && (
          <span className="absolute left-3 top-3 rounded-full bg-background/90 px-2.5 py-1 text-xs font-semibold text-foreground">
            {space.category}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-lg leading-snug">{space.name}</h3>
          <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
        </div>

        {space.description && (
          <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{space.description}</p>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 border-t pt-3 text-sm">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <Users className="h-3.5 w-3.5" />
            {space.capacity} posti
          </span>
          <span className="font-medium">
            {space.rate_hour > 0 ? (
              <>
                {formatMoney(space.rate_hour)}
                <span className="text-muted-foreground"> / ora</span>
              </>
            ) : (
              <span className="text-sage">Gratuito</span>
            )}
          </span>
        </div>
      </div>
    </Link>
  );
}