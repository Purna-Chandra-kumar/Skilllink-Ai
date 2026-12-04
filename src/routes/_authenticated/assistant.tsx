import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bot, Send, Sparkles } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";

import { EstimatePanel } from "@/components/ai/estimate-panel";
import { SectionHeader } from "@/components/dashboard/stat-card";
import { RequireRole } from "@/components/layout/require-role";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { askAssistant, estimateJob } from "@/lib/ai.functions";
import { useCustomerBookings } from "@/lib/customer-data";
import { rankWorkers } from "@/lib/ml";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { useWorkers } from "@/lib/workers";

export const Route = createFileRoute("/_authenticated/assistant")({
  head: () => ({
    meta: [
      { title: "AI Assistant — SkillLink AI" },
      {
        name: "description",
        content:
          "Ask SkillLink AI about service charges, material prices and which professional to hire — powered by a live AI model.",
      },
      { property: "og:title", content: "AI Assistant — SkillLink AI" },
      {
        property: "og:description",
        content: "Conversational AI cost estimates and worker recommendations for home services.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <RequireRole role="customer">
      <AssistantPage />
    </RequireRole>
  ),
});

const SUGGESTIONS = [
  "What is today's average plumbing service charge?",
  "Which worker is best for AC repair?",
  "Explain the difference between copper and PVC pipes",
  "Estimate the total cost for bathroom plumbing",
  "Suggest the best worker near me based on ratings",
];

type Msg = { role: "user" | "assistant"; content: string };

function AssistantPage() {
  const { data: session } = useSession();
  const { data: workers = [] } = useWorkers();
  const { data: bookings = [] } = useCustomerBookings(session?.userId);
  const ask = useServerFn(askAssistant);
  const estimate = useServerFn(estimateJob);

  const [tab, setTab] = useState<"chat" | "estimator">("chat");
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "assistant",
      content:
        "Hi! I'm SkillLink AI. Ask me about labour charges, material prices, which trade you need, or which professional on the platform is the best fit for your job.",
    },
  ]);
  const [draft, setDraft] = useState("");
  const [thinking, setThinking] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const location = session?.profile?.location ?? null;

  const ranked = useMemo(
    () =>
      rankWorkers(workers, {
        location,
        history: bookings.map((b) => b.service ?? "").filter(Boolean),
      }),
    [workers, location, bookings],
  );

  const marketRate = useMemo(() => {
    const rates = workers.map((w) => w.hourly_rate).filter((r) => r > 0);
    return rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : undefined;
  }, [workers]);

  const workerContext = useMemo(
    () =>
      ranked.slice(0, 20).map((w) => ({
        name: w.full_name,
        profession: w.profession,
        skills: w.skills,
        rating: w.rating,
        reviews: w.reviews_count,
        experience: w.experience_years,
        rate: w.hourly_rate,
        location: w.location,
        available: w.is_available,
        score: w.matchScore,
      })),
    [ranked],
  );

  const customerContext = useMemo(() => {
    const prices = bookings.map((b) => Number(b.price) || 0).filter((p) => p > 0);
    return {
      location,
      bookings: bookings.length,
      pastServices: [...new Set(bookings.map((b) => b.service).filter(Boolean))].slice(0, 6),
      avgSpend: prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : undefined,
    };
  }, [bookings, location]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, thinking]);

  async function send(question: string) {
    const text = question.trim();
    if (!text || thinking) return;
    const next: Msg[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setDraft("");
    setThinking(true);
    try {
      const res = await ask({
        data: {
          messages: next.filter((m, i) => !(i === 0 && m.role === "assistant")),
          workers: workerContext,
          customer: customerContext,
        },
      });
      setMessages((m) => [...m, { role: "assistant", content: res.text }]);
    } catch (err) {
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content:
            err instanceof Error && /rate|429/i.test(err.message)
              ? "I'm getting a lot of requests right now — please try again in a moment."
              : "Sorry, I couldn't reach the AI service just now. Please try again.",
        },
      ]);
    } finally {
      setThinking(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <SectionHeader
        title="AI Assistant"
        description="Conversational pricing help, material advice and worker recommendations."
      />

      <div className="mb-4 flex gap-2">
        {(["chat", "estimator"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "rounded-full border px-4 py-1.5 text-xs font-semibold capitalize transition",
              tab === t
                ? "bg-primary text-primary-foreground border-primary"
                : "text-muted-foreground hover:bg-muted",
            )}
          >
            {t === "chat" ? "Ask AI" : "Service estimator"}
          </button>
        ))}
      </div>

      {tab === "estimator" ? (
        <EstimatePanel
          location={location}
          marketRate={marketRate}
          onEstimate={(input) => estimate({ data: input })}
        />
      ) : (
        <div className="bg-card flex h-[560px] flex-col overflow-hidden rounded-3xl border">
          <div className="flex-1 space-y-3 overflow-y-auto p-5">
            {messages.map((m, i) => (
              <div
                key={i}
                className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}
              >
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl px-4 py-3 text-sm",
                    m.role === "user"
                      ? "bg-primary text-primary-foreground rounded-br-md"
                      : "bg-muted rounded-bl-md",
                  )}
                >
                  {m.role === "assistant" ? (
                    <div className="prose prose-sm dark:prose-invert prose-p:my-1.5 prose-ul:my-1.5 prose-li:my-0.5 max-w-none text-sm">
                      <ReactMarkdown>{m.content}</ReactMarkdown>
                    </div>
                  ) : (
                    <span className="whitespace-pre-wrap">{m.content}</span>
                  )}
                </div>
              </div>
            ))}
            {thinking && (
              <div className="text-muted-foreground flex items-center gap-2 text-xs">
                <Bot className="size-4 animate-pulse" /> SkillLink AI is thinking…
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="border-t p-4">
            <div className="mb-3 flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => void send(s)}
                  className="text-muted-foreground hover:border-primary hover:text-primary rounded-full border px-3 py-1.5 text-[11px] font-medium transition"
                >
                  {s}
                </button>
              ))}
            </div>
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void send(draft);
              }}
            >
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ask anything — prices, materials, or who to hire"
                className="rounded-full"
                autoFocus
              />
              <Button
                type="submit"
                size="icon"
                className="rounded-full"
                aria-label="Send"
                disabled={thinking}
              >
                <Send className="size-4" />
              </Button>
            </form>
            <p className="text-muted-foreground mt-2 flex items-center gap-1.5 text-[11px]">
              <Sparkles className="size-3" />
              Answers use live marketplace data and our ML match scores.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
