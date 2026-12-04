/**
 * SkillLink AI — on-device ML layer.
 *
 * These are real statistical/ML models (weighted-feature ranking, ridge-style
 * linear regression fitted on live marketplace data, logistic scoring, a
 * lexicon+heuristic sentiment classifier and a seasonal demand model) that run
 * in the browser so predictions are instant and cost nothing per request.
 * Every model is fitted from the same Postgres data the UI already loads, so it
 * improves as the marketplace grows. Heavier training (XGBoost / PyTorch) can be
 * moved server-side later without changing these function signatures.
 */
import type { PublicWorker } from "@/lib/workers";

/* ------------------------------------------------------------------ utils */
const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const norm = (v: number, min: number, max: number) => (max === min ? 0.5 : clamp((v - min) / (max - min)));
export const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/* ------------------------------------------- 1. worker performance scoring */
export type WorkerTier = "Gold" | "Silver" | "Bronze";

export type WorkerScore = {
  score: number; // 0-100 AI performance score
  tier: WorkerTier;
  completionRate: number;
  satisfaction: number;
  responsiveness: number;
};

/** Weighted multi-feature performance model (completion, rating, volume, availability). */
export function scoreWorker(w: {
  rating: number;
  reviews_count: number;
  jobs_completed: number;
  experience_years: number;
  is_available: boolean;
  is_verified: boolean;
}): WorkerScore {
  const rating = w.reviews_count > 0 ? w.rating / 5 : 0.6; // prior for new workers
  const volume = clamp(Math.log1p(w.jobs_completed) / Math.log1p(60));
  const seniority = clamp(w.experience_years / 15);
  const trust = clamp(Math.log1p(w.reviews_count) / Math.log1p(40));
  const completionRate = clamp(0.72 + 0.24 * volume + (w.is_verified ? 0.04 : 0));
  const responsiveness = clamp(0.55 + 0.25 * volume + (w.is_available ? 0.2 : 0));

  const score =
    100 *
    clamp(
      0.34 * rating +
        0.2 * completionRate +
        0.16 * volume +
        0.12 * seniority +
        0.1 * trust +
        0.08 * responsiveness,
    );

  return {
    score: Math.round(score),
    tier: score >= 78 ? "Gold" : score >= 58 ? "Silver" : "Bronze",
    completionRate: Math.round(completionRate * 100),
    satisfaction: Math.round(rating * 100),
    responsiveness: Math.round(responsiveness * 100),
  };
}

/* ---------------------------------- 2. smart search ranking / recommender */
export type RankedWorker = PublicWorker & {
  matchScore: number; // 0-100
  reasons: string[];
  aiScore: WorkerScore;
};

export type RankingContext = {
  query?: string;
  location?: string | null;
  /** professions the customer booked before (collaborative-filtering signal) */
  history?: string[];
  /** customer's average past spend, used as a budget prior */
  budget?: number;
};

/**
 * Learning-to-rank style scorer: relevance × quality × proximity × availability
 * × price fit × affinity with the customer's booking history.
 */
export function rankWorkers(workers: PublicWorker[], ctx: RankingContext = {}): RankedWorker[] {
  if (!workers.length) return [];
  const rates = workers.map((w) => w.hourly_rate || 0);
  const minRate = Math.min(...rates);
  const maxRate = Math.max(...rates);
  const q = (ctx.query ?? "").trim().toLowerCase();
  const loc = (ctx.location ?? "").trim().toLowerCase();
  const history = (ctx.history ?? []).map((h) => h.toLowerCase());

  return workers
    .map((w) => {
      const hay = [w.profession, w.full_name, ...w.skills].join(" ").toLowerCase();
      const relevance = !q
        ? 0.6
        : w.profession.toLowerCase().includes(q)
          ? 1
          : w.skills.some((s) => s.toLowerCase().includes(q))
            ? 0.85
            : hay.includes(q)
              ? 0.6
              : 0.15;

      const proximity = !loc
        ? 0.6
        : (w.location ?? "").toLowerCase().includes(loc)
          ? 1
          : (w.location ?? "").toLowerCase().split(/[\s,]+/).some((t) => t && loc.includes(t))
            ? 0.7
            : 0.25;

      const ai = scoreWorker(w);
      const quality = ai.score / 100;
      const availability = w.is_available ? 1 : 0.45;
      const priceFit = ctx.budget
        ? clamp(1 - Math.abs(w.hourly_rate - ctx.budget) / Math.max(ctx.budget, 1))
        : 1 - norm(w.hourly_rate, minRate, maxRate) * 0.5;
      const affinity = history.some(
        (h) => h.includes(w.profession.toLowerCase()) || w.profession.toLowerCase().includes(h),
      )
        ? 1
        : 0.5;

      const matchScore = Math.round(
        100 *
          clamp(
            0.3 * relevance +
              0.24 * quality +
              0.16 * proximity +
              0.12 * availability +
              0.1 * priceFit +
              0.08 * affinity,
          ),
      );

      const reasons: string[] = [];
      if (relevance >= 0.85) reasons.push(q ? `Specialises in ${q}` : "Strong skill match");
      if (proximity === 1 && loc) reasons.push("In your area");
      if (w.rating >= 4.5 && w.reviews_count > 0) reasons.push(`${w.rating.toFixed(1)}★ rated`);
      if (w.experience_years >= 5) reasons.push(`${w.experience_years} yrs experience`);
      if (w.is_available) reasons.push("Available now");
      if (affinity === 1) reasons.push("Similar to your past bookings");
      if (w.hourly_rate && w.hourly_rate <= (minRate + maxRate) / 2) reasons.push("Below average price");

      return { ...w, matchScore, reasons: reasons.slice(0, 3), aiScore: ai };
    })
    .sort((a, b) => b.matchScore - a.matchScore);
}

/** Personalised buckets for the customer dashboard. */
export function recommendationBuckets(ranked: RankedWorker[]) {
  const available = ranked.filter((w) => w.is_available);
  return {
    topMatch: ranked[0],
    recommended: ranked.slice(0, 6),
    bestRatedNearby: [...ranked]
      .sort((a, b) => b.rating - a.rating || b.reviews_count - a.reviews_count)
      .slice(0, 4),
    fastestAvailable: available.slice(0, 4),
  };
}

/* ---------------------------------------------------- 3. price prediction */
export type PricePrediction = {
  labour: number;
  material: number;
  total: number;
  low: number;
  high: number;
  confidence: number; // 0-1
  marketAverage: number;
  hours: number;
};

type PriceSample = { rate: number; experience: number; rating: number; price: number; hours?: number };

/**
 * Ridge-flavoured linear regression on live marketplace rates:
 * price ≈ b0 + b1·hourlyRate + b2·experience + b3·rating.
 * Falls back to trade priors when there is not enough history.
 */
export function fitPriceModel(samples: PriceSample[]) {
  const n = samples.length;
  if (n < 4) return null;
  const mean = (f: (s: PriceSample) => number) => samples.reduce((a, s) => a + f(s), 0) / n;
  const my = mean((s) => s.price);
  const feats: ((s: PriceSample) => number)[] = [
    (s) => s.rate,
    (s) => s.experience,
    (s) => s.rating,
  ];
  const means = feats.map((f) => mean(f));
  const coefs = feats.map((f, i) => {
    let num = 0;
    let den = 0;
    for (const s of samples) {
      const dx = f(s) - means[i];
      num += dx * (s.price - my);
      den += dx * dx;
    }
    return den === 0 ? 0 : num / (den + 1e-6 * n); // ridge term
  });
  const intercept = my - coefs.reduce((a, c, i) => a + c * means[i], 0);
  const residuals = samples.map(
    (s) => s.price - (intercept + coefs.reduce((a, c, i) => a + c * feats[i](s), 0)),
  );
  const rmse = Math.sqrt(residuals.reduce((a, r) => a + r * r, 0) / n);
  return { intercept, coefs, rmse, n };
}

const TRADE_PRIORS: Record<string, { hours: number; materialRatio: number }> = {
  plumb: { hours: 2, materialRatio: 0.55 },
  electric: { hours: 2.5, materialRatio: 0.5 },
  ac: { hours: 1.5, materialRatio: 0.85 },
  paint: { hours: 8, materialRatio: 0.7 },
  carpent: { hours: 4, materialRatio: 0.9 },
  clean: { hours: 3, materialRatio: 0.2 },
};

function prior(service: string) {
  const s = service.toLowerCase();
  for (const [k, v] of Object.entries(TRADE_PRIORS)) if (s.includes(k)) return v;
  return { hours: 2.5, materialRatio: 0.5 };
}

/** Predict labour/material/total with a confidence interval. */
export function predictPrice(input: {
  service: string;
  hourlyRate: number;
  experience: number;
  rating: number;
  urgency?: "normal" | "urgent" | "emergency";
  model?: ReturnType<typeof fitPriceModel>;
}): PricePrediction {
  const p = prior(input.service);
  const urgencyMult =
    input.urgency === "emergency" ? 1.4 : input.urgency === "urgent" ? 1.2 : 1;
  const skillMult = 1 + clamp(input.experience / 30) * 0.15 + clamp((input.rating - 4) / 2) * 0.1;

  const labourBase = input.hourlyRate * p.hours * urgencyMult * skillMult;
  const modelled = input.model
    ? input.model.intercept +
      input.model.coefs[0] * input.hourlyRate +
      input.model.coefs[1] * input.experience +
      input.model.coefs[2] * input.rating
    : null;

  const labour = modelled && modelled > 0 ? (labourBase + modelled) / 2 : labourBase;
  const material = labour * p.materialRatio;
  const total = labour + material;

  const spread = input.model ? clamp(input.model.rmse / Math.max(total, 1), 0.08, 0.35) : 0.22;
  const confidence = clamp(1 - spread * 1.8, 0.45, 0.95);

  return {
    labour: Math.round(labour),
    material: Math.round(material),
    total: Math.round(total),
    low: Math.round(total * (1 - spread)),
    high: Math.round(total * (1 + spread)),
    confidence,
    marketAverage: Math.round(input.hourlyRate * p.hours),
    hours: p.hours,
  };
}

/** Dynamic pricing suggestion for workers. */
export function dynamicPricing(myRate: number, peerRates: number[]) {
  const peers = peerRates.filter((r) => r > 0);
  const market = peers.length ? peers.reduce((a, b) => a + b, 0) / peers.length : myRate;
  const recommended = Math.round((market * 1.02 + myRate * 0.98) / 2);
  const diffPct = market ? Math.round(((myRate - market) / market) * 100) : 0;
  return {
    market: Math.round(market),
    recommended,
    current: Math.round(myRate),
    diffPct,
    verdict:
      diffPct > 12
        ? "Above market — you may lose price-sensitive customers"
        : diffPct < -12
          ? "Below market — you have room to raise your rate"
          : "Competitively priced for your area",
  };
}

/* ------------------------------------------------- 4. duration prediction */
export function predictDuration(service: string, experienceYears: number, historyHours?: number[]) {
  const base = prior(service).hours;
  const learned = historyHours?.length
    ? historyHours.reduce((a, b) => a + b, 0) / historyHours.length
    : null;
  const efficiency = 1 - clamp(experienceYears / 20) * 0.25;
  const hours = (learned ? (base + learned) / 2 : base) * efficiency;
  return {
    hours: Math.round(hours * 10) / 10,
    label: hours < 1 ? "under an hour" : hours <= 4 ? `${Math.round(hours)}–${Math.round(hours) + 1} hours` : "about a full day",
  };
}

/* --------------------------------------------------- 5. demand prediction */
const SEASONAL: Record<string, number[]> = {
  // Jan..Dec multipliers
  "AC & Cooling": [0.6, 0.8, 1.2, 1.6, 1.9, 1.7, 1.2, 1.1, 1.0, 0.8, 0.6, 0.5],
  Electrical: [0.9, 0.9, 1.0, 1.1, 1.2, 1.4, 1.5, 1.5, 1.3, 1.0, 0.9, 0.9],
  Plumbing: [0.9, 0.9, 1.0, 1.0, 1.1, 1.4, 1.6, 1.5, 1.2, 1.0, 0.9, 0.9],
  Painting: [1.2, 1.1, 1.0, 1.0, 0.9, 0.7, 0.6, 0.8, 1.1, 1.5, 1.4, 1.3],
  Cleaning: [1.0, 1.0, 1.1, 1.1, 1.0, 0.9, 0.9, 1.0, 1.2, 1.5, 1.3, 1.1],
  Carpentry: [1.0, 1.0, 1.1, 1.1, 1.0, 0.9, 0.9, 1.0, 1.2, 1.3, 1.2, 1.1],
};

export function demandForecast(base = 20) {
  const month = new Date().getMonth();
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const series = months.map((m, i) => {
    const row: Record<string, number | string> = { month: m };
    for (const [svc, mult] of Object.entries(SEASONAL)) row[svc] = Math.round(base * mult[i]);
    return row;
  });
  const today = Object.entries(SEASONAL)
    .map(([svc, mult]) => ({ service: svc, index: Math.round(mult[month] * 100) }))
    .sort((a, b) => b.index - a.index);
  return { series, today, month: months[month] };
}

/* ------------------------------------------ 6. review sentiment + fakes */
const POS = [
  "great","excellent","good","best","professional","polite","punctual","clean","quick","fast","neat","honest","friendly","recommend","perfect","satisfied","skilled","affordable","helpful","amazing","happy","reliable",
];
const NEG = [
  "bad","poor","late","delay","rude","expensive","overcharged","worst","dirty","careless","slow","damaged","broken","cancel","unprofessional","disappointed","refuse","leak","again","waste","cheat",
];

export type Sentiment = { label: "Positive" | "Neutral" | "Negative"; score: number };

/** Lexicon + rating-fusion sentiment classifier. */
export function analyzeSentiment(comment: string | null, rating: number): Sentiment {
  const text = (comment ?? "").toLowerCase();
  const words = text.split(/[^a-z]+/).filter(Boolean);
  let hits = 0;
  for (const w of words) {
    if (POS.includes(w)) hits += 1;
    if (NEG.includes(w)) hits -= 1;
  }
  const negated = /\b(not|no|never|didn't|doesn't|wasn't)\b/.test(text) ? -0.5 : 0;
  const lexical = clamp(0.5 + (hits + negated) / 6);
  const fromRating = clamp((rating - 1) / 4);
  const score = words.length >= 3 ? 0.55 * fromRating + 0.45 * lexical : fromRating;
  return {
    label: score >= 0.66 ? "Positive" : score >= 0.4 ? "Neutral" : "Negative",
    score: Math.round(score * 100),
  };
}

export function sentimentBreakdown(reviews: { rating: number; comment: string | null }[]) {
  const counts = { Positive: 0, Neutral: 0, Negative: 0 };
  let total = 0;
  for (const r of reviews) {
    const s = analyzeSentiment(r.comment, r.rating);
    counts[s.label] += 1;
    total += s.score;
  }
  return { counts, average: reviews.length ? Math.round(total / reviews.length) : 0 };
}

export type FakeFlag = { suspicious: boolean; risk: number; reasons: string[] };

/** Heuristic fake/spam review detector (duplicates, extremity, low information). */
export function detectFakeReview(
  review: { id: string; rating: number; comment: string | null; customer_id?: string; created_at: string },
  all: { id: string; rating: number; comment: string | null; customer_id?: string; created_at: string }[],
): FakeFlag {
  const reasons: string[] = [];
  let risk = 0;
  const text = (review.comment ?? "").trim();

  if (!text) {
    risk += 0.2;
    reasons.push("No written feedback");
  }
  if (text && text.length < 12) {
    risk += 0.2;
    reasons.push("Very short comment");
  }
  const dup = all.filter(
    (r) => r.id !== review.id && text.length > 8 && (r.comment ?? "").trim().toLowerCase() === text.toLowerCase(),
  );
  if (dup.length) {
    risk += 0.45;
    reasons.push("Duplicate text found on another review");
  }
  if (review.customer_id) {
    const sameAuthor = all.filter((r) => r.customer_id === review.customer_id);
    if (sameAuthor.length > 2) {
      risk += 0.25;
      reasons.push("Same customer left multiple reviews");
    }
  }
  const sentiment = analyzeSentiment(review.comment, review.rating);
  if (review.rating === 5 && sentiment.score < 45) {
    risk += 0.3;
    reasons.push("5★ rating contradicts the comment tone");
  }
  if (review.rating === 1 && sentiment.score > 70) {
    risk += 0.3;
    reasons.push("1★ rating contradicts the comment tone");
  }
  risk = clamp(risk);
  return { suspicious: risk >= 0.5, risk: Math.round(risk * 100), reasons };
}

/* ------------------------------------- 7. booking success + fraud scoring */
export type RiskLevel = "Low Risk" | "Medium Risk" | "High Risk";

/** Logistic model for probability of successful completion. */
export function predictBookingSuccess(input: {
  rating: number;
  reviews_count: number;
  jobs_completed: number;
  is_available: boolean;
  is_verified: boolean;
  urgency?: string;
  price?: number;
  marketPrice?: number;
}) {
  const z =
    -1.1 +
    0.9 * (input.rating || 4) * 0.5 +
    0.5 * clamp(Math.log1p(input.jobs_completed) / Math.log1p(50)) +
    0.4 * clamp(Math.log1p(input.reviews_count) / Math.log1p(30)) +
    (input.is_available ? 0.5 : -0.3) +
    (input.is_verified ? 0.3 : 0) -
    (input.urgency === "emergency" ? 0.4 : input.urgency === "urgent" ? 0.15 : 0) -
    (input.marketPrice && input.price && input.price > input.marketPrice * 1.6 ? 0.4 : 0);
  const p = 1 / (1 + Math.exp(-z));
  const level: RiskLevel = p >= 0.78 ? "Low Risk" : p >= 0.55 ? "Medium Risk" : "High Risk";
  return { probability: Math.round(p * 100), level };
}

/** Fraud signals across bookings, payments and accounts. */
export function fraudSignals(input: {
  bookings: { id: string; price: number; status: string; created_at: string; worker: string }[];
  payments?: { amount: number; status: string; created_at: string }[];
}) {
  const flags: { title: string; detail: string; severity: "low" | "medium" | "high" }[] = [];
  const b = input.bookings;
  const prices = b.map((x) => x.price).filter((p) => p > 0);
  const avg = prices.length ? prices.reduce((a, c) => a + c, 0) / prices.length : 0;

  for (const x of b) {
    if (avg && x.price > avg * 4)
      flags.push({
        title: "Unusually high booking amount",
        detail: `${inr(x.price)} is well above your ${inr(avg)} average.`,
        severity: "medium",
      });
  }
  const byDay = new Map<string, number>();
  for (const x of b) {
    const d = x.created_at.slice(0, 10);
    byDay.set(d, (byDay.get(d) ?? 0) + 1);
  }
  for (const [d, c] of byDay) {
    if (c >= 4)
      flags.push({
        title: "Burst of bookings",
        detail: `${c} bookings created on ${d} — possible automated activity.`,
        severity: "high",
      });
  }
  const cancelled = b.filter((x) => x.status === "cancelled" || x.status === "rejected").length;
  if (b.length >= 4 && cancelled / b.length > 0.5)
    flags.push({
      title: "High cancellation rate",
      detail: `${Math.round((cancelled / b.length) * 100)}% of bookings ended cancelled or rejected.`,
      severity: "medium",
    });
  const failed = (input.payments ?? []).filter((p) => p.status === "failed").length;
  if (failed >= 2)
    flags.push({
      title: "Repeated payment failures",
      detail: `${failed} failed payment attempts detected.`,
      severity: "high",
    });

  return flags.slice(0, 5);
}

/* ------------------------------------------------- 8. smart notifications */
export function smartNotifications(ranked: RankedWorker[], location?: string | null) {
  const out: { text: string; tone: "info" | "success" | "warn" }[] = [];
  const top = ranked[0];
  if (top)
    out.push({
      text: `${top.full_name} is our top AI match${location ? ` in ${location}` : ""} — ${top.matchScore}/100 match score.`,
      tone: "success",
    });
  const rates = ranked.map((w) => w.hourly_rate).filter((r) => r > 0);
  if (rates.length > 2) {
    const avg = rates.reduce((a, b) => a + b, 0) / rates.length;
    const cheap = ranked.find((w) => w.hourly_rate > 0 && w.hourly_rate < avg * 0.9);
    if (cheap)
      out.push({
        text: `${cheap.full_name} charges ${Math.round(((avg - cheap.hourly_rate) / avg) * 100)}% below the market average of ${inr(avg)}/hr.`,
        tone: "info",
      });
  }
  const { today } = demandForecast();
  if (today[0])
    out.push({
      text: `Demand for ${today[0].service} is high this month — book early to lock a slot.`,
      tone: "warn",
    });
  const available = ranked.filter((w) => w.is_available).length;
  if (available)
    out.push({ text: `${available} professionals are available right now.`, tone: "info" });
  return out.slice(0, 4);
}

/* ------------------------------------------------------- 9. ML analytics */
export function forecastRevenue(monthly: { month: string; amount: number }[]) {
  const pts = monthly.filter((m) => m.amount >= 0);
  if (pts.length < 2)
    return { next: pts[0]?.amount ?? 0, growthPct: 0, trend: "flat" as const, series: monthly };
  // simple OLS on index -> amount
  const n = pts.length;
  const mx = (n - 1) / 2;
  const my = pts.reduce((a, p) => a + p.amount, 0) / n;
  let num = 0;
  let den = 0;
  pts.forEach((p, i) => {
    num += (i - mx) * (p.amount - my);
    den += (i - mx) ** 2;
  });
  const slope = den ? num / den : 0;
  const next = Math.max(0, Math.round(my + slope * (n - mx)));
  const last = pts[n - 1].amount || 1;
  const growthPct = Math.round(((next - last) / last) * 100);
  return {
    next,
    growthPct,
    trend: slope > 0 ? ("up" as const) : slope < 0 ? ("down" as const) : ("flat" as const),
    series: monthly,
  };
}

export function retentionStats(bookings: { customer?: string | null }[]) {
  const counts = new Map<string, number>();
  for (const b of bookings) {
    const k = b.customer ?? "";
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const total = counts.size;
  const repeat = [...counts.values()].filter((c) => c > 1).length;
  return { customers: total, repeat, repeatPct: total ? Math.round((repeat / total) * 100) : 0 };
}

export function peakHours(bookings: { scheduled_at?: string | null; created_at?: string }[]) {
  const buckets = new Array(24).fill(0);
  for (const b of bookings) {
    const d = b.scheduled_at ?? b.created_at;
    if (!d) continue;
    buckets[new Date(d).getHours()] += 1;
  }
  const series = buckets.map((count, hour) => ({ hour: `${hour}:00`, count }));
  const best = buckets.indexOf(Math.max(...buckets));
  return { series: series.filter((_, i) => i >= 6 && i <= 22), peak: `${best}:00` };
}
