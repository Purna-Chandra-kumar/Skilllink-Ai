/** Server-only prompt + helper layer for SkillLink AI's assistant features. */

export type MarketWorker = {
  name: string;
  profession: string;
  skills: string[];
  rating: number;
  reviews: number;
  experience: number;
  rate: number;
  location: string | null;
  available: boolean;
  score: number;
};

export const ASSISTANT_SYSTEM = [
  "You are SkillLink AI's assistant for a hyperlocal home-services marketplace in India.",
  "You help customers with: service pricing (labour + materials in INR), material choices",
  "(e.g. copper vs PVC pipe), which trade/worker type to hire, cost estimates for jobs,",
  "and picking the best professional from the marketplace list you are given.",
  "",
  "Rules:",
  "- Always answer in Indian Rupees (₹) with realistic 2026 metro ranges.",
  "- Be conversational and concise: short paragraphs, markdown bullets, bold key numbers.",
  "- When recommending a worker, only use professionals from the MARKETPLACE list provided.",
  "  Mention their name, rating, experience and hourly rate, and say why they match.",
  "- When quoting a price, briefly explain WHY it varies (skill level, urgency, material grade,",
  "  travel, season) and give 1-2 practical tips to reduce cost.",
  "- If information is missing, state your assumption instead of asking many questions.",
  "- Never invent workers, bookings or payment details.",
  "- Keep answers under ~220 words unless the user asks for a detailed breakdown.",
].join("\n");

export const ESTIMATOR_SYSTEM = [
  "You are SkillLink AI's service cost estimator for home services in India (INR, 2026 prices).",
  "Given a customer's job description, produce a realistic estimate.",
  "Costs are numbers in rupees (no symbols, no ranges). low/high must bracket the total",
  "as a confidence interval (roughly ±15-25%).",
  "Keep the explanation short and practical: why labour varies, why material prices differ,",
  "whether this quote is reasonable, and how to reduce cost.",
  "Duration is human readable, e.g. '1-2 hours' or 'about half a day'.",
].join("\n");

export function marketplaceContext(workers: MarketWorker[]) {
  if (!workers.length) return "MARKETPLACE: (no professionals listed yet)";
  const rows = workers
    .slice(0, 25)
    .map(
      (w) =>
        `- ${w.name} | ${w.profession} | skills: ${w.skills.join(", ") || "n/a"} | rating ${w.rating.toFixed(1)} (${w.reviews} reviews) | ${w.experience} yrs | ₹${w.rate}/hr | ${w.location ?? "location n/a"} | ${w.available ? "available now" : "busy"} | AI match score ${w.score}/100`,
    )
    .join("\n");
  return `MARKETPLACE (live professionals on SkillLink AI, ranked by our ML match score):\n${rows}`;
}

export function customerContext(input?: {
  location?: string | null;
  pastServices?: string[];
  bookings?: number;
  avgSpend?: number;
}) {
  if (!input) return "";
  const bits = [
    input.location ? `location: ${input.location}` : null,
    input.bookings ? `${input.bookings} past bookings` : null,
    input.pastServices?.length ? `previously booked: ${input.pastServices.join(", ")}` : null,
    input.avgSpend ? `average spend ₹${Math.round(input.avgSpend)}` : null,
  ].filter(Boolean);
  return bits.length ? `CUSTOMER PROFILE: ${bits.join(" | ")}` : "";
}

export function reviewsContext(reviews: { rating: number; comment: string }[]) {
  return reviews
    .slice(0, 60)
    .map((r) => `- ${r.rating}/5: ${r.comment.replace(/\s+/g, " ").slice(0, 240)}`)
    .join("\n");
}
