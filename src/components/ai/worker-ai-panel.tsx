import { motion } from "framer-motion";
import { AlertTriangle, Brain, ShieldCheck, Sparkles, TrendingUp } from "lucide-react";
import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as ReTooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  demandForecast,
  dynamicPricing,
  forecastRevenue,
  fraudSignals,
  inr,
  peakHours,
  scoreWorker,
  sentimentBreakdown,
} from "@/lib/ml";

type Booking = {
  id: string;
  price: number;
  status: string;
  created_at: string;
  scheduled_at?: string | null;
  customer_name?: string;
};

export function WorkerAiPanel({
  worker,
  bookings,
  reviews,
  monthly,
  peerRates,
}: {
  worker: {
    rating: number;
    reviews_count: number;
    jobs_completed: number;
    experience_years: number;
    is_available: boolean;
    is_verified: boolean;
    hourly_rate: number;
  };
  bookings: Booking[];
  reviews: { rating: number; comment: string | null }[];
  monthly: { month: string; earnings: number }[];
  peerRates: number[];
}) {
  const score = useMemo(
    () =>
      scoreWorker({
        rating: worker.rating,
        reviews_count: worker.reviews_count,
        jobs_completed: worker.jobs_completed,
        experience_years: worker.experience_years,
        is_available: worker.is_available,
        is_verified: worker.is_verified,
      }),
    [worker, bookings],
  );

  const revenue = useMemo(
    () => forecastRevenue(monthly.map((m) => ({ month: m.month, amount: m.earnings }))),
    [monthly],
  );
  const pricing = useMemo(
    () => dynamicPricing(worker.hourly_rate, peerRates),
    [worker.hourly_rate, peerRates],
  );
  const hours = useMemo(() => peakHours(bookings), [bookings]);
  const demand = useMemo(() => demandForecast(Math.max(6, bookings.length || 12)), [bookings]);
  const sentiment = useMemo(() => sentimentBreakdown(reviews), [reviews]);
  const flags = useMemo(
    () =>
      fraudSignals({
        bookings: bookings.map((b) => ({
          id: b.id,
          price: b.price,
          status: b.status,
          created_at: b.created_at,
          worker: "me",
        })),
      }),
    [bookings],
  );

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="mt-8 space-y-4"
    >
      <div className="flex items-center gap-2">
        <Brain className="text-primary size-4" />
        <h2 className="text-sm font-semibold">AI &amp; ML insights</h2>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="bg-card rounded-3xl border p-5">
          <p className="text-muted-foreground text-xs font-semibold uppercase">Performance score</p>
          <p className="mt-1 text-3xl font-bold">
            {score.score}
            <span className="text-muted-foreground text-base font-medium">/100</span>
          </p>
          <span className="bg-primary-soft text-primary mt-2 inline-block rounded-full px-2.5 py-1 text-[11px] font-semibold">
            {score.tier} tier
          </span>
          <dl className="text-muted-foreground mt-4 space-y-2 text-xs">
            {[
              ["Completion rate", score.completionRate],
              ["Satisfaction", score.satisfaction],
              ["Responsiveness", score.responsiveness],
            ].map(([label, val]) => (
              <div key={label as string}>
                <div className="flex justify-between">
                  <span>{label}</span>
                  <span className="text-foreground font-medium">{val}%</span>
                </div>
                <div className="bg-muted mt-1 h-1.5 overflow-hidden rounded-full">
                  <div className="bg-primary h-full" style={{ width: `${val as number}%` }} />
                </div>
              </div>
            ))}
          </dl>
        </div>

        <div className="bg-card rounded-3xl border p-5">
          <p className="text-muted-foreground text-xs font-semibold uppercase">
            Predicted next month
          </p>
          <p className="mt-1 text-3xl font-bold">{inr(revenue.next)}</p>
          <p
            className={
              "mt-1 flex items-center gap-1 text-xs font-medium " +
              (revenue.trend === "down" ? "text-destructive" : "text-primary")
            }
          >
            <TrendingUp className="size-3.5" />
            {revenue.growthPct >= 0 ? "+" : ""}
            {revenue.growthPct}% vs last month
          </p>
          <p className="text-muted-foreground mt-4 text-xs">
            Peak booking hour: <span className="text-foreground font-semibold">{hours.peak}</span>
          </p>
          <p className="text-muted-foreground mt-2 text-xs">
            Review sentiment:{" "}
            <span className="text-foreground font-semibold">{sentiment.average}/100</span> ·{" "}
            {sentiment.counts.Positive} positive, {sentiment.counts.Neutral} neutral,{" "}
            {sentiment.counts.Negative} negative
          </p>
        </div>

        <div className="bg-card rounded-3xl border p-5">
          <p className="text-muted-foreground text-xs font-semibold uppercase">Smart pricing</p>
          <p className="mt-1 text-3xl font-bold">{inr(pricing.recommended)}</p>
          <p className="text-muted-foreground text-xs">recommended hourly rate</p>
          <dl className="text-muted-foreground mt-4 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span>Your rate</span>
              <span className="text-foreground font-medium">{inr(pricing.current)}</span>
            </div>
            <div className="flex justify-between">
              <span>Market average</span>
              <span className="text-foreground font-medium">{inr(pricing.market)}</span>
            </div>
          </dl>
          <p className="bg-primary-soft text-primary mt-3 rounded-2xl px-3 py-2 text-[11px] font-medium">
            {pricing.verdict}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="bg-card rounded-3xl border p-5 lg:col-span-3">
          <h3 className="text-sm font-semibold">Predicted demand by month</h3>
          <p className="text-muted-foreground mt-1 text-xs">
            Seasonal model · highest demand now: {demand.today[0]?.service}
          </p>
          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={demand.series} margin={{ left: -20, right: 6, top: 6 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={11} />
                <YAxis tickLine={false} axisLine={false} fontSize={11} />
                <ReTooltip contentStyle={{ borderRadius: 12, border: "1px solid var(--color-border)" }} />
                <Bar dataKey="Plumbing" fill="var(--color-primary)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Electrical" fill="var(--color-accent)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-card rounded-3xl border p-5 lg:col-span-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck className="text-primary size-4" /> Risk monitor
          </h3>
          {flags.length === 0 ? (
            <p className="text-muted-foreground mt-4 text-xs">
              No unusual booking or payment activity detected on your account.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {flags.map((f, i) => (
                <li key={i} className="flex gap-2.5">
                  <AlertTriangle
                    className={
                      "mt-0.5 size-4 shrink-0 " +
                      (f.severity === "high" ? "text-destructive" : "text-warning")
                    }
                  />
                  <div>
                    <p className="text-xs font-semibold">{f.title}</p>
                    <p className="text-muted-foreground text-xs">{f.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="text-muted-foreground mt-4 flex items-center gap-1.5 text-[11px]">
            <Sparkles className="size-3" /> Generated on-device by SkillLink ML models.
          </p>
        </div>
      </div>
    </motion.section>
  );
}
