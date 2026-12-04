export type AssistantMessage = { role: "user" | "assistant"; content: string };

type PriceGuide = {
  keywords: string[];
  service: string;
  labour: [number, number];
  materials: { name: string; range: [number, number]; unit: string }[];
  visit: [number, number];
  tips: string[];
};

/**
 * Local pricing model (Indian metro averages, INR).
 * Replace `estimate()` with a live pricing API or LLM call when available —
 * the message shape stays identical, so the UI needs no changes.
 */
const GUIDES: PriceGuide[] = [
  {
    keywords: ["plumb", "pipe", "pvc", "tap", "faucet", "leak", "drain", "geyser", "toilet"],
    service: "Plumbing",
    labour: [350, 900],
    materials: [
      { name: "1-inch PVC pipe", range: [90, 160], unit: "per metre" },
      { name: "PVC elbow / joint", range: [25, 70], unit: "per piece" },
      { name: "Standard tap / faucet", range: [450, 1800], unit: "per piece" },
      { name: "Geyser inlet kit", range: [600, 1400], unit: "per set" },
    ],
    visit: [150, 300],
    tips: [
      "Ask for a leak inspection before replacing any pipe — repairs are often 60% cheaper.",
      "Buy fittings yourself if you can; markups on materials are usually 15–25%.",
    ],
  },
  {
    keywords: ["electric", "wiring", "fan", "switch", "socket", "mcb", "light", "inverter"],
    service: "Electrical work",
    labour: [400, 1200],
    materials: [
      { name: "1.5 sq mm copper wire", range: [1200, 2200], unit: "per 90 m coil" },
      { name: "Modular switch + plate", range: [120, 450], unit: "per point" },
      { name: "MCB (single pole)", range: [180, 550], unit: "per piece" },
      { name: "Ceiling fan", range: [1400, 4500], unit: "per unit" },
    ],
    visit: [200, 350],
    tips: [
      "Full-house rewiring is quoted per point (₹300–₹700/point) rather than hourly.",
      "Always confirm the electrician uses ISI-marked copper wire.",
    ],
  },
  {
    keywords: ["ac", "air condition", "cooling", "gas refill", "split", "window unit"],
    service: "AC service & repair",
    labour: [450, 1100],
    materials: [
      { name: "Gas refill (R32/R410)", range: [1800, 3500], unit: "per unit" },
      { name: "Capacitor replacement", range: [500, 1200], unit: "per piece" },
      { name: "Copper piping", range: [450, 800], unit: "per metre" },
    ],
    visit: [300, 500],
    tips: [
      "A basic wet service is ₹500–₹800 per unit; deep chemical wash is ₹1,200–₹1,800.",
      "Annual maintenance contracts often cost less than two individual services.",
    ],
  },
  {
    keywords: ["paint", "wall", "putty", "primer", "distemper", "emulsion"],
    service: "Painting",
    labour: [12, 25],
    materials: [
      { name: "Interior emulsion", range: [280, 650], unit: "per litre" },
      { name: "Wall putty", range: [22, 40], unit: "per kg" },
      { name: "Primer", range: [180, 350], unit: "per litre" },
    ],
    visit: [0, 200],
    tips: [
      "Painting is charged per sq ft of wall area, not per hour.",
      "Two coats of emulsion over putty is the standard finish quoted by most painters.",
    ],
  },
  {
    keywords: ["carpent", "wood", "furniture", "door", "cupboard", "hinge"],
    service: "Carpentry",
    labour: [400, 950],
    materials: [
      { name: "Plywood (18 mm BWR)", range: [75, 130], unit: "per sq ft" },
      { name: "Laminate sheet", range: [700, 2200], unit: "per sheet" },
      { name: "Hinges / handles", range: [60, 400], unit: "per piece" },
    ],
    visit: [200, 400],
    tips: ["Small repairs (door alignment, hinge fixing) are usually a flat ₹300–₹600."],
  },
  {
    keywords: ["clean", "housekeep", "sofa", "bathroom deep", "pest"],
    service: "Cleaning",
    labour: [300, 700],
    materials: [{ name: "Cleaning chemicals", range: [150, 500], unit: "per job" }],
    visit: [0, 200],
    tips: ["Deep cleaning a 2BHK typically costs ₹2,500–₹4,500 including materials."],
  },
];

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export function estimate(question: string): string {
  const q = question.toLowerCase();
  const guide = GUIDES.find((g) => g.keywords.some((k) => q.includes(k)));

  if (!guide) {
    return [
      "I couldn't match that to a specific trade yet. Here are typical ranges across SkillLink AI:",
      "",
      "• Visit / inspection charge: ₹150 – ₹500",
      "• Labour: ₹350 – ₹1,200 per hour depending on trade and urgency",
      "• Emergency or same-day work: add 25–40%",
      "",
      "Try naming the trade — plumbing, electrical, AC, painting, carpentry or cleaning — and I'll break down labour and material costs.",
      "",
      "Note: these are model estimates. Live market pricing integration is coming soon.",
    ].join("\n");
  }

  const isPerSqFt = guide.service === "Painting";
  const lines: string[] = [
    `${guide.service} — estimated costs`,
    "",
    `Labour: ${inr(guide.labour[0])} – ${inr(guide.labour[1])} ${isPerSqFt ? "per sq ft" : "per hour"}`,
    `Visit / inspection: ${guide.visit[1] === 0 ? "usually free" : `${inr(guide.visit[0])} – ${inr(guide.visit[1])}`}`,
    "",
    "Materials:",
    ...guide.materials.map((m) => `• ${m.name}: ${inr(m.range[0])} – ${inr(m.range[1])} ${m.unit}`),
    "",
    `Typical total for a small job: ${inr(guide.labour[0] + guide.visit[0])} – ${inr(
      guide.labour[1] * 2 + guide.visit[1],
    )}`,
    "",
    "Recommendations:",
    ...guide.tips.map((t) => `• ${t}`),
    "",
    "Note: model estimate only — real-time market pricing integration will be added later.",
  ];
  return lines.join("\n");
}
