import { createFileRoute } from "@tanstack/react-router";
import { Star } from "lucide-react";
import { useState } from "react";

import { ReviewDialog } from "@/components/customer/review-dialog";
import { Button } from "@/components/ui/button";
import { useCustomerBookings, type CustomerBooking } from "@/lib/customer-data";

import { EmptyState, SectionHeader } from "@/components/dashboard/stat-card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useMyWorkerProfile, useSession } from "@/lib/session";
import { useWorkerReviews } from "@/lib/worker-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/reviews")({
  head: () => ({
    meta: [
      { title: "Reviews — SkillLink AI" },
      {
        name: "description",
        content: "Rate the pros you hire and read verified reviews from your neighbourhood.",
      },
      { property: "og:title", content: "Reviews — SkillLink AI" },
      {
        property: "og:description",
        content: "Rate the pros you hire and read verified reviews from your neighbourhood.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ReviewsPage,
});

function Stars({ value }: { value: number }) {
  return (
    <span className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={cn(
            "size-4",
            i <= value ? "fill-warning text-warning" : "text-muted-foreground/40",
          )}
        />
      ))}
    </span>
  );
}

function ReviewsPage() {
  const { data: session } = useSession();
  const isWorker = session?.role === "worker";
  const { data: wp } = useMyWorkerProfile(isWorker ? session?.userId : undefined);
  const { data: reviews, isLoading } = useWorkerReviews(isWorker ? wp?.id : undefined);

  const rows = reviews ?? [];
  const avg = rows.length ? rows.reduce((s, r) => s + r.rating, 0) / rows.length : 0;

  if (!isWorker) return <CustomerReviews />;

  return (
    <div className="mx-auto max-w-4xl">
      <SectionHeader title="Reviews" description="What customers say about your work." />

      <div className="bg-card mb-6 flex items-center gap-5 rounded-3xl border p-6">
        <div>
          <p className="text-4xl font-bold tracking-tight">{avg.toFixed(1)}</p>
          <div className="mt-2">
            <Stars value={Math.round(avg)} />
          </div>
        </div>
        <div className="text-muted-foreground text-sm">
          Based on {rows.length} verified review{rows.length === 1 ? "" : "s"}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <div key={i} className="bg-muted h-28 animate-pulse rounded-3xl" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          title="No reviews yet"
          description="Complete your first jobs and customer ratings will show up here."
        />
      ) : (
        <div className="space-y-3">
          {rows.map((r) => (
            <div key={r.id} className="bg-card card-lift rounded-3xl border p-5">
              <div className="flex items-start gap-4">
                <Avatar className="size-11">
                  <AvatarImage src={r.customer_avatar ?? undefined} alt="" />
                  <AvatarFallback className="bg-primary-soft text-primary text-xs font-semibold">
                    {r.customer_name.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">{r.customer_name}</p>
                    <span className="text-muted-foreground text-xs">
                      {new Date(r.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <Stars value={r.rating} />
                    <span className="text-muted-foreground text-xs">{r.service}</span>
                  </div>
                  {r.comment && <p className="mt-2 text-sm">{r.comment}</p>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Customer side: pending ratings for paid jobs plus reviews already written. */
function CustomerReviews() {
  const { data: session } = useSession();
  const { data: bookings = [], isLoading } = useCustomerBookings(session?.userId);
  const [reviewFor, setReviewFor] = useState<CustomerBooking | null>(null);

  const pending = bookings.filter((b) => b.payment_status === "paid" && !b.reviewed);
  const done = bookings.filter((b) => b.reviewed);
  const customerName = session?.profile?.full_name?.trim() || "A customer";

  return (
    <div className="mx-auto max-w-4xl">
      <SectionHeader
        title="Reviews"
        description="Rate the pros you hire once a job is completed and paid."
      />

      {isLoading ? (
        <div className="bg-muted h-28 animate-pulse rounded-3xl" />
      ) : pending.length === 0 && done.length === 0 ? (
        <EmptyState
          title="Nothing to review yet"
          description="After you pay for a completed booking you can rate the professional here."
        />
      ) : (
        <div className="space-y-6">
          {pending.length > 0 && (
            <div className="space-y-3">
              <p className="text-sm font-semibold">Waiting for your rating</p>
              {pending.map((b) => (
                <div
                  key={b.id}
                  className="bg-card flex flex-wrap items-center justify-between gap-3 rounded-3xl border p-5"
                >
                  <div>
                    <p className="font-semibold">{b.worker_name}</p>
                    <p className="text-muted-foreground text-sm">
                      {b.service} · {b.short_id}
                    </p>
                  </div>
                  <Button size="sm" onClick={() => setReviewFor(b)}>
                    Write a review
                  </Button>
                </div>
              ))}
            </div>
          )}

          {done.length > 0 && (
            <div className="space-y-3">
              <p className="text-sm font-semibold">Your reviews</p>
              {done.map((b) => (
                <div key={b.id} className="bg-card rounded-3xl border p-5">
                  <p className="font-semibold">{b.worker_name}</p>
                  <p className="text-muted-foreground text-sm">{b.service} · reviewed</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {reviewFor && session && (
        <ReviewDialog
          booking={reviewFor}
          customerId={session.userId}
          customerName={customerName}
          open
          onOpenChange={(v) => !v && setReviewFor(null)}
        />
      )}
    </div>
  );
}
