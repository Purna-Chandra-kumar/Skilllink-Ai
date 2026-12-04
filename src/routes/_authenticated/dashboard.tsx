import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { motion } from "framer-motion";
import {
  BadgeCheck,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  Clock,
  IndianRupee,
  Loader2,
  MessageSquare,
  Search,
  Star,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as ReTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { WorkerAiPanel } from "@/components/ai/worker-ai-panel";
import { WorkerCard } from "@/components/customer/worker-card";
import { EmptyState, SectionHeader, StatCard, StatusBadge } from "@/components/dashboard/stat-card";
import { WorkerProfileForm } from "@/components/worker/worker-profile-form";
import { Button } from "@/components/ui/button";
import { useCustomerBookings } from "@/lib/customer-data";
import {
  isWorkerProfileComplete,
  useMyWorkerProfile,
  useSession,
  type SessionData,
} from "@/lib/session";
import { useWorkers, type PublicWorker } from "@/lib/workers";
import { useMyMessages, useWorkerBookings, useWorkerReviews } from "@/lib/worker-data";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — SkillLink AI" },
      {
        name: "description",
        content:
          "Browse verified local professionals or track your jobs, earnings and ratings as a SkillLink AI professional.",
      },
      { property: "og:title", content: "Dashboard — SkillLink AI" },
      { property: "og:description", content: "Your SkillLink AI dashboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { data: session, isLoading } = useSession();

  if (isLoading || !session) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="text-muted-foreground size-5 animate-spin" />
      </div>
    );
  }

  return session.role === "worker" ? (
    <WorkerHome session={session} />
  ) : (
    <CustomerDashboard session={session} />
  );
}

/* ------------------------- worker ------------------------- */

function WorkerHome({ session }: { session: SessionData }) {
  const { data: wp, isLoading } = useMyWorkerProfile(session.userId);
  const complete = isWorkerProfileComplete(wp, session.profile);

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="text-muted-foreground size-5 animate-spin" />
      </div>
    );
  }

  // First-time setup only — once a profile exists we go straight to the dashboard.
  if (!complete) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <SectionHeader
          title="Set up your professional profile"
          description="Complete this once — customers can then find and book you. You can edit it any time in Settings."
        />
        <WorkerProfileForm
          userId={session.userId}
          profile={session.profile}
          workerProfile={wp ?? null}
          submitLabel="Finish setup"
        />
      </div>
    );
  }

  return <WorkerAnalytics session={session} workerProfileId={wp!.id} wp={wp!} />;
}

function WorkerAnalytics({
  session,
  workerProfileId,
  wp,
}: {
  session: SessionData;
  workerProfileId: string;
  wp: NonNullable<ReturnType<typeof useMyWorkerProfile>["data"]>;
}) {
  const { data: bookings = [], isLoading } = useWorkerBookings(workerProfileId);
  const { data: reviews = [] } = useWorkerReviews(workerProfileId);
  const { data: messages = [] } = useMyMessages(session.userId);
  const { data: allWorkers = [] } = useWorkers();

  const stats = useMemo(() => {
    const today = new Date().toDateString();
    const isToday = (b: (typeof bookings)[number]) =>
      new Date(b.scheduled_at ?? b.created_at).toDateString() === today;

    const completed = bookings.filter((b) => b.status === "completed");
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    const monthlyEarnings = completed
      .filter((b) => new Date(b.created_at) >= monthStart)
      .reduce((sum, b) => sum + b.price, 0);

    const avgRating = reviews.length
      ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
      : Number(wp.rating ?? 0);

    return {
      total: bookings.length,
      today: bookings.filter(isToday).length,
      completed: completed.length,
      pending: bookings.filter((b) => b.status === "pending" || b.status === "accepted").length,
      monthlyEarnings,
      avgRating,
      unread: messages.filter((m) => m.receiver_id === session.userId && !m.is_read).length,
    };
  }, [bookings, reviews, messages, session.userId, wp.rating]);

  const chartData = useMemo(() => {
    const months: { month: string; earnings: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i, 1);
      const key = d.toLocaleString("en-IN", { month: "short" });
      const earnings = bookings
        .filter((b) => {
          const bd = new Date(b.created_at);
          return (
            b.status === "completed" &&
            bd.getMonth() === d.getMonth() &&
            bd.getFullYear() === d.getFullYear()
          );
        })
        .reduce((s, b) => s + b.price, 0);
      months.push({ month: key, earnings });
    }
    return months;
  }, [bookings]);

  return (
    <div className="mx-auto w-full max-w-6xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <SectionHeader
          title={`Welcome back, ${(session.profile?.full_name || "Pro").split(" ")[0]}`}
          description={`${wp.profession} · ${wp.service_area ?? session.profile?.location ?? "Service area not set"}`}
        />
        <Button asChild variant="outline" className="rounded-full">
          <Link to="/settings">Edit profile</Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total bookings" value={stats.total} icon={CalendarCheck} index={0} />
        <StatCard label="Today's bookings" value={stats.today} icon={CalendarDays} index={1} />
        <StatCard
          label="Completed jobs"
          value={stats.completed}
          icon={CheckCircle2}
          tone="accent"
          index={2}
        />
        <StatCard
          label="Pending jobs"
          value={stats.pending}
          icon={Clock}
          tone="warning"
          index={3}
        />
        <StatCard
          label="Monthly earnings"
          value={`₹${stats.monthlyEarnings.toLocaleString("en-IN")}`}
          hint="Completed jobs this month"
          icon={IndianRupee}
          index={4}
        />
        <StatCard
          label="Average rating"
          value={stats.avgRating ? stats.avgRating.toFixed(1) : "—"}
          hint={`${reviews.length} review${reviews.length === 1 ? "" : "s"}`}
          icon={Star}
          tone="warning"
          index={5}
        />
        <StatCard
          label="Unread messages"
          value={stats.unread}
          icon={MessageSquare}
          tone="muted"
          index={6}
        />
        <StatCard
          label="Availability"
          value={wp.is_available ? "Available" : "Paused"}
          hint={wp.working_hours ?? "Hours not set"}
          icon={BadgeCheck}
          tone={wp.is_available ? "accent" : "muted"}
          index={7}
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-5">
        <div className="bg-card rounded-3xl border p-5 lg:col-span-3">
          <h2 className="text-sm font-semibold">Earnings (last 6 months)</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ left: -18, right: 6, top: 6 }}>
                <defs>
                  <linearGradient id="earn" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--color-border)"
                  vertical={false}
                />
                <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis tickLine={false} axisLine={false} fontSize={12} />
                <ReTooltip
                  formatter={(v: number) => [`₹${v.toLocaleString("en-IN")}`, "Earnings"]}
                  contentStyle={{ borderRadius: 12, border: "1px solid var(--color-border)" }}
                />
                <Area
                  type="monotone"
                  dataKey="earnings"
                  stroke="var(--color-primary)"
                  strokeWidth={2}
                  fill="url(#earn)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-card rounded-3xl border p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Recent bookings</h2>
            <Link to="/bookings" className="text-primary text-xs font-semibold hover:underline">
              View all
            </Link>
          </div>
          {isLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="text-muted-foreground size-5 animate-spin" />
            </div>
          ) : bookings.length === 0 ? (
            <p className="text-muted-foreground py-10 text-center text-sm">
              No bookings yet — keep your availability on to get discovered.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {bookings.slice(0, 6).map((b) => (
                <li key={b.id} className="flex items-center gap-3 border-b pb-3 last:border-0">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{b.customer_name}</p>
                    <p className="text-muted-foreground truncate text-xs">
                      {b.service} ·{" "}
                      {new Date(b.scheduled_at ?? b.created_at).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                  <StatusBadge status={b.status} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <WorkerAiPanel
        worker={{
          rating: stats.avgRating,
          reviews_count: reviews.length,
          jobs_completed: stats.completed,
          experience_years: wp.experience_years ?? 0,
          is_available: Boolean(wp.is_available),
          is_verified: Boolean(wp.is_verified),
          hourly_rate: Number(wp.hourly_rate ?? 0),
        }}
        bookings={bookings.map((b) => ({
          id: b.id,
          price: b.price,
          status: b.status,
          created_at: b.created_at,
          scheduled_at: b.scheduled_at,
        }))}
        reviews={reviews.map((r) => ({ rating: r.rating, comment: r.comment }))}
        monthly={chartData}
        peerRates={allWorkers
          .filter((w) => w.user_id !== session.userId)
          .map((w) => w.hourly_rate)}
      />
    </div>
  );
}

/* ------------------------- customer ------------------------- */

const CATEGORIES = [
  "Electrician",
  "Plumber",
  "Carpenter",
  "AC Service",
  "Painter",
  "Cleaner",
  "Mechanic",
  "Tutor",
];

function CustomerDashboard({ session }: { session: SessionData }) {
  const navigate = useNavigate();
  const { data: workers = [], isLoading } = useWorkers();
  const { data: bookings = [] } = useCustomerBookings(session.userId);
  const [q, setQ] = useState("");

  const city = (session.profile?.location ?? "").trim().toLowerCase();

  const nearby = useMemo(
    () =>
      city
        ? workers.filter((w) => (w.location ?? "").toLowerCase().includes(city)).slice(0, 3)
        : workers.slice(0, 3),
    [workers, city],
  );
  const topRated = useMemo(
    () => [...workers].sort((a, b) => b.rating - a.rating).slice(0, 3),
    [workers],
  );
  const recent = useMemo(
    () =>
      [...workers]
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .slice(0, 3),
    [workers],
  );

  const active = bookings.filter(
    (b) => b.status === "pending" || b.status === "accepted" || b.status === "in_progress",
  ).length;

  function goSearch() {
    void navigate({ to: "/find-workers" });
  }

  return (
    <div className="mx-auto w-full max-w-6xl">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-foreground text-2xl font-bold tracking-tight sm:text-3xl">
          Welcome back
          {session.profile?.full_name ? `, ${session.profile.full_name.split(" ")[0]}` : ""} 👋
        </h1>
        <p className="text-muted-foreground mt-1.5 text-sm">
          Book trusted local professionals in {session.profile?.location || "your area"}.
        </p>
      </motion.div>

      <div className="bg-card shadow-soft mt-6 flex flex-col gap-2 rounded-3xl border p-2 sm:flex-row sm:items-center sm:rounded-full">
        <div className="flex flex-1 items-center gap-3 px-4 py-3">
          <Search className="text-muted-foreground size-4.5 shrink-0" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && goSearch()}
            aria-label="Quick search"
            placeholder="What do you need help with today?"
            className="text-foreground placeholder:text-muted-foreground w-full bg-transparent text-sm outline-none"
          />
        </div>
        <Button className="rounded-full sm:mr-1" onClick={goSearch}>
          Find workers
        </Button>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Active bookings" value={active} icon={CalendarCheck} />
        <StatCard label="Total bookings" value={bookings.length} icon={CalendarDays} index={1} />
        <StatCard
          label="Professionals available"
          value={workers.filter((w) => w.is_available).length}
          icon={BadgeCheck}
          tone="accent"
          index={2}
        />
      </div>

      <section className="mt-8">
        <h2 className="text-sm font-semibold">Popular categories</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={goSearch}
              className="bg-card hover:border-primary hover:text-primary rounded-full border px-4 py-2 text-xs font-semibold transition"
            >
              {c}
            </button>
          ))}
        </div>
      </section>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="text-muted-foreground size-5 animate-spin" />
        </div>
      ) : workers.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No professionals listed yet"
            description="Verified workers will appear here as soon as they join."
          />
        </div>
      ) : (
        <>
          <WorkerRow
            title={city ? `Workers near ${session.profile?.location}` : "Nearby workers"}
            workers={nearby}
            session={session}
          />
          <WorkerRow title="Top rated workers" workers={topRated} session={session} />
          <WorkerRow title="Recently joined" workers={recent} session={session} />
        </>
      )}
    </div>
  );
}

function WorkerRow({
  title,
  workers,
  session,
}: {
  title: string;
  workers: PublicWorker[];
  session: SessionData;
}) {
  if (!workers.length) return null;
  return (
    <section className="mt-8">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold">{title}</h2>
        <Link to="/find-workers" className="text-primary text-xs font-semibold hover:underline">
          View all
        </Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {workers.map((w, i) => (
          <WorkerCard key={w.id} worker={w} session={session} index={i} />
        ))}
      </div>
    </section>
  );
}
