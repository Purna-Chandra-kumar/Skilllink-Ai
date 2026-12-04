import { createServerFn } from "@tanstack/react-start";
import { generateText, NoObjectGeneratedError, Output } from "ai";
import { z } from "zod";

import { CHAT_MODEL, createAiGatewayProvider, requireAiApiKey } from "./ai-gateway.server";
import {
  ASSISTANT_SYSTEM,
  ESTIMATOR_SYSTEM,
  customerContext,
  marketplaceContext,
  reviewsContext,
} from "./ai-prompts.server";

const WorkerCtx = z.object({
  name: z.string(),
  profession: z.string(),
  skills: z.array(z.string()),
  rating: z.number(),
  reviews: z.number(),
  experience: z.number(),
  rate: z.number(),
  location: z.string().nullable(),
  available: z.boolean(),
  score: z.number(),
});

const AskInput = z.object({
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string() })),
  workers: z.array(WorkerCtx).default([]),
  customer: z
    .object({
      location: z.string().nullable().optional(),
      pastServices: z.array(z.string()).optional(),
      bookings: z.number().optional(),
      avgSpend: z.number().optional(),
    })
    .optional(),
});

/** Conversational AI assistant (pricing, materials, worker recommendations). */
export const askAssistant = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => AskInput.parse(input))
  .handler(async ({ data }) => {
    const gateway = createAiGatewayProvider(requireAiApiKey());
    const system = [
      ASSISTANT_SYSTEM,
      "",
      marketplaceContext(data.workers),
      customerContext(data.customer),
    ]
      .filter(Boolean)
      .join("\n");

    const { text } = await generateText({
      model: gateway(CHAT_MODEL),
      system,
      messages: data.messages.slice(-14),
    });
    return { text };
  });

const EstimateInput = z.object({
  description: z.string().min(3),
  location: z.string().nullable().optional(),
  urgency: z.enum(["normal", "urgent", "emergency"]).default("normal"),
  marketRate: z.number().optional(),
});

const EstimateSchema = z.object({
  service: z.string(),
  worker_type: z.string(),
  labour_cost: z.number(),
  material_cost: z.number(),
  total_cost: z.number(),
  low: z.number(),
  high: z.number(),
  duration: z.string(),
  materials: z.array(z.object({ item: z.string(), cost: z.number() })),
  why_labour_varies: z.string(),
  why_materials_vary: z.string(),
  is_reasonable: z.string(),
  savings_tips: z.array(z.string()),
});

export type AiEstimate = z.infer<typeof EstimateSchema>;

/** AI service estimator with a price explanation. */
export const estimateJob = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => EstimateInput.parse(input))
  .handler(async ({ data }): Promise<AiEstimate> => {
    const gateway = createAiGatewayProvider(requireAiApiKey(), {
      structuredOutputs: true,
    });

    const prompt = [
      `Job: ${data.description}`,
      data.location ? `Location: ${data.location}` : "",
      `Urgency: ${data.urgency}`,
      data.marketRate ? `Local marketplace average hourly rate: ₹${Math.round(data.marketRate)}` : "",
      "Give at most 6 material line items and at most 3 savings tips.",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      const { output } = await generateText({
        model: gateway(CHAT_MODEL),
        system: ESTIMATOR_SYSTEM,
        prompt,
        output: Output.object({ schema: EstimateSchema }),
      });
      return {
        ...output,
        materials: output.materials.slice(0, 6),
        savings_tips: output.savings_tips.slice(0, 3),
      };
    } catch (error) {
      if (NoObjectGeneratedError.isInstance(error) && error.text) {
        const parsed = EstimateSchema.safeParse(
          JSON.parse(error.text.slice(error.text.indexOf("{"), error.text.lastIndexOf("}") + 1)),
        );
        if (parsed.success) return parsed.data;
      }
      throw error;
    }
  });

const SummaryInput = z.object({
  reviews: z.array(z.object({ rating: z.number(), comment: z.string() })).min(1),
});

/** AI review summary — themes instead of 100 individual reviews. */
export const summarizeReviews = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => SummaryInput.parse(input))
  .handler(async ({ data }) => {
    const gateway = createAiGatewayProvider(requireAiApiKey());
    const { text } = await generateText({
      model: gateway(CHAT_MODEL),
      system:
        "Summarise customer reviews of a home-services professional in 3-4 short markdown bullets: what customers praise, overall quality, and any recurring complaint. Under 90 words. No preamble.",
      prompt: reviewsContext(data.reviews),
    });
    return { summary: text };
  });

const ChatSummaryInput = z.object({
  messages: z.array(z.object({ from: z.string(), text: z.string() })).min(1),
});

/** AI chat summary for a conversation thread. */
export const summarizeChat = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => ChatSummaryInput.parse(input))
  .handler(async ({ data }) => {
    const gateway = createAiGatewayProvider(requireAiApiKey());
    const { text } = await generateText({
      model: gateway(CHAT_MODEL),
      system:
        "Summarise this customer↔professional chat as 3-5 very short markdown bullets covering the request, what was agreed, any price mentioned, and the next step. Under 70 words. No preamble.",
      prompt: data.messages
        .slice(-40)
        .map((m) => `${m.from}: ${m.text}`)
        .join("\n"),
    });
    return { summary: text };
  });

