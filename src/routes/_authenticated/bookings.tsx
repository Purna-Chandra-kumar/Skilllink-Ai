import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { PayDialog } from "@/components/customer/pay-dialog";
import { ReviewDialog } from "@/components/customer/review-dialog";
import { EmptyState, SectionHeader, StatusBadge } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";
import { useCustomerBookings, type CustomerBooking } from "@/lib/customer-data";
import { useMyWorkerProfile, useSession } from "@/lib/session";
import { updateBookingStatus, useWorkerBookings, type BookingStatus } from "@/lib/worker-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/bookings")({
  head: () => ({
    meta: [
      { title: "Bookings — SkillLink AI" },
      {
        name: "description",
        content: "Track requests, schedules and job status across every service you book.",
      },
      { property: "og:title", content: "Bookings — SkillLink AI" },
      {
        property: "og:description",
        content: "Track requests, schedules and job status across every service you book.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BookingsPage,
});

const RANGES = ["all", "today", "week", "month"] as const;
type Range = (typeof RANGES)[number];
const STATUSES: (BookingStatus | "all")[] = [
  "all",
  "pending",
  "accepted",
  "in_progress",
  "completed",
  "cancelled",
];

function inRange(iso: string | null, range: Range) {
  if (range === "all") return true;
  if (!iso) return false;
  const d = new Date(iso).getTime();
  const now = Date.now();
  const days = range === "today" ? 1 : range === "week" ? 7 : 30;
  return d >= now - days * 86_400_000 && d <= now + days * 86_400_000;
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "rounded-full border px-3.5 py-1.5 text-xs font-semibold capitalize transition",
        active
          ? "bg-primary text-primary-foreground border-primary"
          : "text-muted-foreground hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}

function BookingsPage() {
  const { data: session } = useSession();
  const isWorker = session?.role === "worker";
  const { data: wp } = useMyWorkerProfile(isWorker ? session?.userId : undefined);
  const workerQuery = useWorkerBookings(isWorker ? wp?.id : undefined);
  const customerQuery = useCustomerBookings(!isWorker ? session?.userId : undefined);
  const queryClient = useQueryClient();

  const [range, setRange] = useState<Range>("all");
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("all");
  const [payFor, setPayFor] = useState<CustomerBooking | null>(null);
  const [reviewFor, setReviewFor] = useState<CustomerBooking | null>(null);

  const loading = isWorker ? workerQuery.isLoading : customerQuery.isLoading;
  const customerName = session?.profile?.full_name?.trim() || "A customer";
  const workerName = session?.profile?.full_name?.trim() || "Your professional";

  const workerRows = useMemo(
    () =>
      (workerQuery.data ?? []).filter(
        (b) =>
          (status === "all" || b.status === status) &&
          inRange(b.scheduled_at ?? b.created_at, range),
      ),
    [workerQuery.data, status, range],
  );

  const customerRows = useMemo(
    () =>
      (customerQuery.data ?? []).filter(
        (b) =>
          (status === "all" || b.status === status) &&
          inRange(b.scheduled_at ?? b.created_at, range),
      ),
    [customerQuery.data, status, range],
  );

  async function advance(
    bookingId: string,
    customerId: string,
    service: string,
    next: BookingStatus,
  ) {
    try {
      await updateBookingStatus({ bookingId, customerId, workerName, service, next });
      toast.success(
        next === "accepted"
          ? "Booking accepted — chat is now open with the customer."
          : next === "completed"
            ? "Marked as completed. The customer can now pay."
            : "Booking updated",
      );
      await queryClient.invalidateQueries({ queryKey: ["worker-bookings"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update booking");
    }
  }

  const empty = isWorker ? workerRows.length === 0 : customerRows.length === 0;

  return (
    <div className="mx-auto max-w-6xl">
      <SectionHeader
        title={isWorker ? "Bookings" : "Booking history"}
        description={
          isWorker
            ? "Every job request assigned to you, with schedule and status controls."
            : "Track requests, payments and reviews across every service you book."
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {RANGES.map((r) => (
          <Chip key={r} active={range === r} onClick={() => setRange(r)}>
            {r}
          </Chip>
        ))}
        <span className="bg-border mx-1 w-px" />
        {STATUSES.map((s) => (
          <Chip key={s} active={status === s} onClick={() => setStatus(s)}>
            {s.replace("_", " ")}
          </Chip>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="bg-muted h-28 animate-pulse rounded-3xl" />
          ))}
        </div>
      ) : empty ? (
        <EmptyState
          title="No bookings yet"
          description={
            isWorker
              ? "New job requests from customers will appear here."
              : "Find a professional and book your first service."
          }
        />
      ) : isWorker ? (
        <div className="space-y-3">
          {workerRows.map((b) => (
            <div key={b.id} className="bg-card card-lift rounded-3xl border p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">{b.customer_name}</p>
                  <p className="text-muted-foreground text-sm">{b.service}</p>
                  <p className="text-muted-foreground mt-2 text-xs">
                    {b.scheduled_at
                      ? new Date(b.scheduled_at).toLocaleString()
                      : `Requested ${new Date(b.created_at).toLocaleDateString()}`}
                    {b.address ? ` · ${b.address}` : ""}
                  </p>
                  {b.notes && <p className="text-muted-foreground mt-1 text-xs">{b.notes}</p>}
                </div>
                <div className="text-right">
                  <p className="font-bold">₹{b.price.toLocaleString()}</p>
                  <div className="mt-2 flex flex-wrap justify-end gap-1.5">
                    <StatusBadge status={b.status} />
                    {b.payment_status === "paid" && <StatusBadge status="paid" />}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {b.status === "pending" && (
                  <>
                    <Button
                      size="sm"
                      onClick={() => void advance(b.id, b.customer_id, b.service, "accepted")}
                    >
                      Accept booking
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void advance(b.id, b.customer_id, b.service, "rejected")}
                    >
                      Decline
                    </Button>
                  </>
                )}
                {b.status === "accepted" && (
                  <>
                    <Button
                      size="sm"
                      onClick={() => void advance(b.id, b.customer_id, b.service, "in_progress")}
                    >
                      Start job
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void advance(b.id, b.customer_id, b.service, "completed")}
                    >
                      Mark as completed
                    </Button>
                  </>
                )}
                {b.status === "in_progress" && (
                  <Button
                    size="sm"
                    onClick={() => void advance(b.id, b.customer_id, b.service, "completed")}
                  >
                    Mark as completed
                  </Button>
                )}
                {b.status === "completed" && b.payment_status !== "paid" && (
                  <p className="text-muted-foreground text-xs">Awaiting customer payment…</p>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {customerRows.map((b) => (
            <div key={b.id} className="bg-card card-lift rounded-3xl border p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">{b.worker_name}</p>
                  <p className="text-muted-foreground text-sm">
                    {b.service} · {b.profession}
                  </p>
                  <p className="text-muted-foreground mt-2 text-xs">
                    {b.scheduled_at
                      ? new Date(b.scheduled_at).toLocaleString()
                      : `Requested ${new Date(b.created_at).toLocaleDateString()}`}
                    {b.address ? ` · ${b.address}` : ""}
                  </p>
                  {b.notes && <p className="text-muted-foreground mt-1 text-xs">{b.notes}</p>}
                </div>
                <div className="text-right">
                  <p className="font-bold">₹{b.price.toLocaleString()}</p>
                  <div className="mt-2 flex flex-wrap justify-end gap-1.5">
                    <StatusBadge status={b.status} />
                    {b.payment_status === "paid" && <StatusBadge status="paid" />}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {b.status === "pending" && (
                  <p className="text-muted-foreground text-xs">
                    Waiting for {b.worker_name} to accept — chat unlocks after acceptance.
                  </p>
                )}
                {b.status === "completed" && b.payment_status !== "paid" && (
                  <Button size="sm" onClick={() => setPayFor(b)}>
                    Proceed to payment
                  </Button>
                )}
                {b.payment_status === "paid" && !b.reviewed && (
                  <Button size="sm" variant="outline" onClick={() => setReviewFor(b)}>
                    Write a review
                  </Button>
                )}
                {b.payment_status === "paid" && b.reviewed && (
                  <p className="text-muted-foreground text-xs">Paid · review submitted</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {payFor && session && (
        <PayDialog
          booking={payFor}
          customerId={session.userId}
          customerName={customerName}
          open
          onOpenChange={(v) => !v && setPayFor(null)}
        />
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
