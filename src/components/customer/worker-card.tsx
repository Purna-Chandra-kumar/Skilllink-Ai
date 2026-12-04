import { motion } from "framer-motion";
import { BadgeCheck, Briefcase, CalendarPlus, Clock, MapPin, Phone, Sparkles, Star } from "lucide-react";
import { useState } from "react";

import { BookWorkerDialog } from "@/components/customer/book-worker-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { SessionData } from "@/lib/session";
import { cn } from "@/lib/utils";
import type { PublicWorker } from "@/lib/workers";

export function WorkerCard({
  worker,
  session,
  index = 0,
  matchScore,
  reasons,
  tier,
}: {
  worker: PublicWorker;
  session: SessionData | null | undefined;
  index?: number;
  /** ML match score 0-100 from the ranking model */
  matchScore?: number;
  reasons?: string[];
  tier?: "Gold" | "Silver" | "Bronze";
}) {

  const [open, setOpen] = useState(false);
  const initials = worker.full_name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <>
      <motion.article
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: Math.min(index, 8) * 0.04 }}
        className="card-lift bg-card flex flex-col rounded-3xl border p-5"
      >
        <div className="flex items-start gap-3.5">
          <div className="bg-primary-soft text-primary flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl text-sm font-semibold">
            {worker.avatar_url ? (
              <img
                src={worker.avatar_url}
                alt={worker.full_name}
                className="size-full object-cover"
              />
            ) : (
              initials || "SL"
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h3 className="text-foreground truncate text-sm font-semibold">{worker.full_name}</h3>
              {worker.is_verified && <BadgeCheck className="text-primary size-4 shrink-0" />}
            </div>
            <p className="text-muted-foreground truncate text-xs">{worker.profession}</p>
            <div className="mt-1.5 flex items-center gap-1 text-xs">
              <Star className="fill-warning text-warning size-3.5" />
              <span className="text-foreground font-medium">{worker.rating.toFixed(1)}</span>
              <span className="text-muted-foreground">({worker.reviews_count})</span>
            </div>
          </div>
          <span className="text-right">
            <span className="text-foreground block text-sm font-bold">
              {worker.hourly_rate > 0 ? `₹${worker.hourly_rate}` : "—"}
            </span>
            <span className="text-muted-foreground text-[11px]">per hour</span>
          </span>
        </div>

        {(matchScore !== undefined || tier) && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {matchScore !== undefined && (
              <span className="bg-primary-soft text-primary inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold">
                <Sparkles className="size-3" />
                {matchScore}/100 AI match
              </span>
            )}
            {tier && (
              <span className="bg-muted text-muted-foreground rounded-full px-2.5 py-1 text-[11px] font-semibold">
                {tier} pro
              </span>
            )}
            {reasons?.slice(0, 2).map((r) => (
              <span
                key={r}
                className="text-muted-foreground rounded-full border px-2.5 py-1 text-[11px]"
              >
                {r}
              </span>
            ))}
          </div>
        )}

        {worker.skills.length > 0 && (

          <div className="mt-4 flex flex-wrap gap-1.5">
            {worker.skills.slice(0, 4).map((s) => (
              <Badge key={s} variant="secondary" className="rounded-full font-normal">
                {s}
              </Badge>
            ))}
          </div>
        )}

        <dl className="text-muted-foreground mt-4 space-y-1.5 text-xs">
          <div className="flex items-center gap-2">
            <Briefcase className="size-3.5 shrink-0" />
            <span>
              {worker.experience_years} yr{worker.experience_years === 1 ? "" : "s"} experience
            </span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="size-3.5 shrink-0" />
            <span className="truncate">{worker.location ?? "Location not set"}</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="size-3.5 shrink-0" />
            <span className="truncate">{worker.working_hours ?? "Hours not set"}</span>
          </div>
        </dl>

        <div className="mt-4">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium",
              worker.is_available
                ? "bg-primary-soft text-primary"
                : "bg-muted text-muted-foreground",
            )}
          >
            <span
              className={cn(
                "size-1.5 rounded-full",
                worker.is_available ? "bg-primary" : "bg-muted-foreground",
              )}
            />
            {worker.is_available ? "Available now" : "Unavailable"}
          </span>
        </div>

        <div className="mt-5 flex gap-2">
          <Button size="sm" className="flex-1 rounded-full" onClick={() => setOpen(true)}>
            <CalendarPlus className="size-3.5" />
            Book now
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="flex-1 rounded-full"
            disabled={!worker.phone}
            onClick={() => {
              if (worker.phone) window.location.href = `tel:${worker.phone}`;
            }}
          >
            <Phone className="size-3.5" />
            Contact
          </Button>
        </div>
      </motion.article>

      <BookWorkerDialog worker={worker} session={session} open={open} onOpenChange={setOpen} />
    </>
  );
}
