import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { CreditCard, IndianRupee, TrendingUp, Wallet } from "lucide-react";

import { PayDialog } from "@/components/customer/pay-dialog";
import { EmptyState, SectionHeader, StatCard, StatusBadge } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";
import { useCustomerBookings, type CustomerBooking } from "@/lib/customer-data";
import { useMyWorkerProfile, useSession } from "@/lib/session";
import { useWorkerBookings, useWorkerPayments } from "@/lib/worker-data";

export const Route = createFileRoute("/_authenticated/payments")({
  head: () => ({
    meta: [
      { title: "Payments — SkillLink AI" },
      {
        name: "description",
        content: "Secure payments, invoices and transaction history for every completed job.",
      },
      { property: "og:title", content: "Payments — SkillLink AI" },
      {
        property: "og:description",
        content: "Secure payments, invoices and transaction history for every completed job.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PaymentsPage,
});

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function PaymentsPage() {
  const { data: session } = useSession();
  const isWorker = session?.role === "worker";
  return isWorker ? <WorkerPayments /> : <CustomerPayments />;
}

/** Customer view: what they owe, what they paid. */
function CustomerPayments() {
  const { data: session } = useSession();
  const { data: bookings = [], isLoading } = useCustomerBookings(session?.userId);
  const [payFor, setPayFor] = useState<CustomerBooking | null>(null);

  const paid = bookings.filter((b) => b.payment_status === "paid");
  const due = bookings.filter((b) => b.status === "completed" && b.payment_status !== "paid");
  const spent = paid.reduce((s, b) => s + b.price, 0);
  const outstanding = due.reduce((s, b) => s + b.price, 0);
  const customerName = session?.profile?.full_name?.trim() || "A customer";

  return (
    <div className="mx-auto max-w-6xl">
      <SectionHeader
        title="Payments"
        description="Invoices and transaction history for every service you booked."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Total spent" value={`₹${spent.toLocaleString()}`} icon={IndianRupee} />
        <StatCard
          label="Awaiting payment"
          value={`₹${outstanding.toLocaleString()}`}
          icon={Wallet}
          index={1}
          tone="warning"
        />
        <StatCard
          label="Transactions"
          value={paid.length}
          icon={CreditCard}
          index={2}
          tone="muted"
        />
      </div>

      {due.length > 0 && (
        <div className="mb-6 space-y-3">
          <p className="text-sm font-semibold">Payments due</p>
          {due.map((b) => (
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
              <div className="flex items-center gap-3">
                <span className="font-bold">₹{b.price.toLocaleString()}</span>
                <Button size="sm" onClick={() => setPayFor(b)}>
                  Pay now
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="bg-muted h-40 animate-pulse rounded-3xl" />
      ) : paid.length === 0 ? (
        <EmptyState
          title="No transactions yet"
          description="Payments appear here once you settle a completed booking."
        />
      ) : (
        <div className="bg-card overflow-hidden rounded-3xl border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-muted-foreground text-left text-xs">
              <tr>
                <th className="px-5 py-3 font-semibold">Booking</th>
                <th className="px-5 py-3 font-semibold">Professional</th>
                <th className="px-5 py-3 font-semibold">Method</th>
                <th className="px-5 py-3 font-semibold">Date</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody>
              {paid.map((b) => (
                <tr key={b.id} className="border-t">
                  <td className="px-5 py-3 font-medium">{b.short_id}</td>
                  <td className="px-5 py-3">{b.worker_name}</td>
                  <td className="px-5 py-3 capitalize">{b.payment_method ?? "—"}</td>
                  <td className="text-muted-foreground px-5 py-3">
                    {b.payment_date ? new Date(b.payment_date).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-5 py-3">
                    <StatusBadge status={b.payment_status} />
                  </td>
                  <td className="px-5 py-3 text-right font-semibold">
                    ₹{b.price.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
    </div>
  );
}

function WorkerPayments() {
  const { data: session } = useSession();
  const isWorker = true;
  const { data: wp } = useMyWorkerProfile(session?.userId);
  const { data: bookings } = useWorkerBookings(wp?.id);
  const { data: payments, isLoading } = useWorkerPayments(bookings, Boolean(bookings?.length));

  const rows = payments ?? [];

  const paid = rows.filter((p) => p.status === "paid");
  const total = paid.reduce((s, p) => s + p.amount, 0);
  const pending = rows.filter((p) => p.status === "pending").reduce((s, p) => s + p.amount, 0);
  const now = new Date();
  const thisMonth = paid
    .filter((p) => {
      const d = new Date(p.created_at);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    })
    .reduce((s, p) => s + p.amount, 0);

  const chart = useMemo(() => {
    const buckets = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      return { label: MONTHS[d.getMonth()], key: `${d.getFullYear()}-${d.getMonth()}`, value: 0 };
    });
    for (const p of paid) {
      const d = new Date(p.created_at);
      const b = buckets.find((x) => x.key === `${d.getFullYear()}-${d.getMonth()}`);
      if (b) b.value += p.amount;
    }
    return buckets;
  }, [paid, now]);

  const max = Math.max(1, ...chart.map((c) => c.value));

  return (
    <div className="mx-auto max-w-6xl">
      <SectionHeader
        title="Payments"
        description={
          isWorker
            ? "Earnings, payouts and transaction history for every job."
            : "Invoices and transaction history for every service you booked."
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total earned" value={`₹${total.toLocaleString()}`} icon={IndianRupee} />
        <StatCard
          label="This month"
          value={`₹${thisMonth.toLocaleString()}`}
          icon={TrendingUp}
          index={1}
          tone="accent"
        />
        <StatCard
          label="Pending"
          value={`₹${pending.toLocaleString()}`}
          icon={Wallet}
          index={2}
          tone="warning"
        />
        <StatCard
          label="Transactions"
          value={rows.length}
          icon={CreditCard}
          index={3}
          tone="muted"
        />
      </div>

      <div className="bg-card mb-6 rounded-3xl border p-6">
        <p className="text-sm font-semibold">Earnings, last 6 months</p>
        <div className="mt-6 flex h-44 items-end gap-3">
          {chart.map((c) => (
            <div key={c.key} className="flex flex-1 flex-col items-center gap-2">
              <span className="text-muted-foreground text-[10px] font-medium">
                {c.value ? `₹${c.value.toLocaleString()}` : ""}
              </span>
              <div
                className="bg-primary/85 w-full rounded-t-xl transition-all"
                style={{ height: `${Math.max(4, (c.value / max) * 120)}px` }}
              />
              <span className="text-muted-foreground text-xs">{c.label}</span>
            </div>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="bg-muted h-40 animate-pulse rounded-3xl" />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No transactions yet"
          description="Payments appear here once a booking is paid."
        />
      ) : (
        <div className="bg-card overflow-hidden rounded-3xl border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-muted-foreground text-left text-xs">
              <tr>
                <th className="px-5 py-3 font-semibold">Booking</th>
                <th className="px-5 py-3 font-semibold">Customer</th>
                <th className="px-5 py-3 font-semibold">Method</th>
                <th className="px-5 py-3 font-semibold">Date</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-t">
                  <td className="px-5 py-3 font-medium">{p.short_booking_id}</td>
                  <td className="px-5 py-3">{p.customer_name}</td>
                  <td className="px-5 py-3 capitalize">{p.method}</td>
                  <td className="text-muted-foreground px-5 py-3">
                    {new Date(p.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-5 py-3">
                    <StatusBadge status={p.status} />
                  </td>
                  <td className="px-5 py-3 text-right font-semibold">
                    ₹{p.amount.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
