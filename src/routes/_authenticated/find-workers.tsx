import { createFileRoute } from "@tanstack/react-router";
import { Loader2, MapPin, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { WorkerCard } from "@/components/customer/worker-card";
import { EmptyState, SectionHeader } from "@/components/dashboard/stat-card";
import { RequireRole } from "@/components/layout/require-role";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useCustomerBookings } from "@/lib/customer-data";
import { rankWorkers } from "@/lib/ml";
import { useSession } from "@/lib/session";
import { filterWorkers, useWorkers } from "@/lib/workers";
import { cn } from "@/lib/utils";


export const Route = createFileRoute("/_authenticated/find-workers")({
  head: () => ({
    meta: [
      { title: "Find Workers — SkillLink AI" },
      {
        name: "description",
        content:
          "Browse verified electricians, plumbers, carpenters and more near you, then book instantly.",
      },
      { property: "og:title", content: "Find Workers — SkillLink AI" },
      {
        property: "og:description",
        content: "Browse verified local professionals and book them in seconds.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <RequireRole role="customer">
      <FindWorkersPage />
    </RequireRole>
  ),
});

const SORTS = ["ai", "rating", "price", "experience"] as const;

const SORT_LABELS: Record<(typeof SORTS)[number], string> = {
  ai: "AI best match",
  rating: "Top rated",
  price: "Lowest price",
  experience: "Most experienced",
};

function FindWorkersPage() {
  const { data: session } = useSession();
  const { data: workers = [], isLoading } = useWorkers();
  const { data: bookings = [] } = useCustomerBookings(session?.userId);
  const [q, setQ] = useState("");
  const [loc, setLoc] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sort, setSort] = useState<(typeof SORTS)[number]>("ai");

  const results = useMemo(() => {
    let base = filterWorkers(workers, q, loc);
    if (availableOnly) base = base.filter((w) => w.is_available);
    const prices = bookings.map((b) => Number(b.price) || 0).filter((p) => p > 0);
    const ranked = rankWorkers(base, {
      query: q,
      location: loc || session?.profile?.location,
      history: bookings.map((b) => b.service ?? "").filter(Boolean),
      budget: prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : undefined,
    });
    if (sort === "ai") return ranked;
    return [...ranked].sort((a, b) =>
      sort === "price"
        ? a.hourly_rate - b.hourly_rate
        : sort === "experience"
          ? b.experience_years - a.experience_years
          : b.rating - a.rating,
    );
  }, [workers, q, loc, availableOnly, sort, bookings, session?.profile?.location]);


  return (
    <div className="mx-auto w-full max-w-6xl">
      <SectionHeader
        title="Find workers"
        description="Every verified professional on SkillLink AI — filter, compare and book."
      />

      <div className="bg-card shadow-soft flex flex-col gap-2 rounded-3xl border p-2 sm:flex-row sm:items-center sm:rounded-full">
        <div className="flex flex-1 items-center gap-3 px-4 py-3">
          <Search className="text-muted-foreground size-4.5 shrink-0" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search professionals"
            placeholder="Electrician, plumber, name or skill"
            className="text-foreground placeholder:text-muted-foreground w-full bg-transparent text-sm outline-none"
          />
        </div>
        <span className="bg-border hidden h-8 w-px sm:block" />
        <div className="flex flex-1 items-center gap-3 px-4 py-3 sm:max-w-56">
          <MapPin className="text-muted-foreground size-4.5 shrink-0" />
          <input
            value={loc}
            onChange={(e) => setLoc(e.target.value)}
            aria-label="Location"
            placeholder="Location"
            className="text-foreground placeholder:text-muted-foreground w-full bg-transparent text-sm outline-none"
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Switch id="avail" checked={availableOnly} onCheckedChange={setAvailableOnly} />
        <Label htmlFor="avail" className="text-muted-foreground text-sm">
          Available now only
        </Label>
        <div className="flex gap-2">
          {SORTS.map((s) => (
            <button
              key={s}
              onClick={() => setSort(s)}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-xs font-semibold capitalize transition",
                sort === s
                  ? "bg-primary text-primary-foreground border-primary"
                  : "text-muted-foreground hover:bg-muted",
              )}
            >
              {SORT_LABELS[s]}
            </button>
          ))}
        </div>
        <span className="text-muted-foreground ml-auto text-sm">
          {isLoading
            ? "Loading…"
            : `${results.length} professional${results.length === 1 ? "" : "s"}`}
        </span>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="text-muted-foreground size-5 animate-spin" />
        </div>
      ) : results.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No professionals match your search yet"
            description="Try a different skill or clear the location filter."
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((w, i) => (
            <WorkerCard
              key={w.id}
              worker={w}
              session={session}
              index={i}
              matchScore={w.matchScore}
              reasons={w.reasons}
              tier={w.aiScore.tier}
            />
          ))}

        </div>
      )}
    </div>
  );
}
