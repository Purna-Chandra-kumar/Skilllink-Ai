import { motion } from "framer-motion";
import { Clock, IndianRupee, Loader2, Sparkles, TrendingDown, Wrench } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AiEstimate } from "@/lib/ai.functions";
import { inr } from "@/lib/ml";

export function EstimatePanel({
  onEstimate,
  location,
  marketRate,
}: {
  onEstimate: (input: {
    description: string;
    location?: string | null;
    urgency: "normal" | "urgent" | "emergency";
    marketRate?: number;
  }) => Promise<AiEstimate>;
  location?: string | null;
  marketRate?: number;
}) {
  const [job, setJob] = useState("");
  const [urgency, setUrgency] = useState<"normal" | "urgent" | "emergency">("normal");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiEstimate | null>(null);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (!job.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      setResult(await onEstimate({ description: job.trim(), location, urgency, marketRate }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate an estimate.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={run} className="bg-card space-y-3 rounded-3xl border p-5">
        <label htmlFor="job" className="text-sm font-semibold">
          Describe the job
        </label>
        <Input
          id="job"
          value={job}
          onChange={(e) => setJob(e.target.value)}
          placeholder="e.g. Install two taps and repair one leaking pipe"
          className="rounded-full"
        />
        <div className="flex flex-wrap items-center gap-2">
          {(["normal", "urgent", "emergency"] as const).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => setUrgency(u)}
              className={
                "rounded-full border px-3.5 py-1.5 text-xs font-semibold capitalize transition " +
                (urgency === u
                  ? "bg-primary text-primary-foreground border-primary"
                  : "text-muted-foreground hover:bg-muted")
              }
            >
              {u}
            </button>
          ))}
          <Button type="submit" className="ml-auto rounded-full" disabled={loading || !job.trim()}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
            Estimate cost
          </Button>
        </div>
      </form>

      {error && (
        <p className="bg-destructive/10 text-destructive rounded-2xl px-4 py-3 text-sm">{error}</p>
      )}

      {result && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          <div className="bg-card rounded-3xl border p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-muted-foreground text-xs font-semibold uppercase">
                  {result.service}
                </p>
                <p className="mt-1 text-3xl font-bold tracking-tight">{inr(result.total_cost)}</p>
                <p className="text-muted-foreground mt-1 text-xs">
                  Confidence range {inr(result.low)} – {inr(result.high)}
                </p>
              </div>
              <div className="space-y-1.5 text-xs">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Clock className="size-3.5" /> {result.duration}
                </span>
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Wrench className="size-3.5" /> {result.worker_type}
                </span>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {[
                { label: "Labour cost", value: result.labour_cost },
                { label: "Material cost", value: result.material_cost },
                { label: "Total estimate", value: result.total_cost },
              ].map((row) => (
                <div key={row.label} className="bg-muted/50 rounded-2xl p-4">
                  <p className="text-muted-foreground text-[11px] font-medium">{row.label}</p>
                  <p className="mt-1 text-lg font-bold">{inr(row.value)}</p>
                </div>
              ))}
            </div>

            {result.materials.length > 0 && (
              <ul className="mt-4 space-y-1.5 text-sm">
                {result.materials.map((m) => (
                  <li key={m.item} className="flex justify-between gap-3">
                    <span className="text-muted-foreground">{m.item}</span>
                    <span className="font-medium">{inr(m.cost)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-card space-y-3 rounded-3xl border p-5 text-sm">
            <p className="flex items-center gap-2 font-semibold">
              <IndianRupee className="text-primary size-4" /> Why this price
            </p>
            <p className="text-muted-foreground">{result.why_labour_varies}</p>
            <p className="text-muted-foreground">{result.why_materials_vary}</p>
            <p className="text-primary bg-primary-soft rounded-2xl px-3.5 py-2.5 text-xs font-medium">
              {result.is_reasonable}
            </p>
            {result.savings_tips.length > 0 && (
              <div>
                <p className="flex items-center gap-2 font-semibold">
                  <TrendingDown className="text-primary size-4" /> Ways to save
                </p>
                <ul className="text-muted-foreground mt-2 list-disc space-y-1 pl-5 text-xs">
                  {result.savings_tips.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
}
