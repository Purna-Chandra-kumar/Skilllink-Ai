import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { BookingStatus } from "@/lib/worker-data";

/** Chat unlocks only once a worker has accepted the booking. */
export const CHAT_STATUSES = ["accepted", "in_progress", "completed"] as const;

export const shortId = (id: string) => `#${id.slice(0, 8).toUpperCase()}`;

export type CustomerBooking = {
  id: string;
  short_id: string;
  worker_id: string;
  worker_user_id: string | null;
  worker_name: string;
  worker_phone: string | null;
  worker_avatar: string | null;
  profession: string;
  service: string;
  scheduled_at: string | null;
  created_at: string;
  status: BookingStatus;
  payment_status: string;
  payment_method: string | null;
  payment_date: string | null;
  price: number;
  address: string | null;
  notes: string | null;
  reviewed: boolean;
};

/** Every booking the signed-in customer made, joined with worker profile + payment. */
export function useCustomerBookings(customerId?: string) {
  return useQuery({
    queryKey: ["customer-bookings", customerId],
    enabled: Boolean(customerId),
    staleTime: 15_000,
    queryFn: async (): Promise<CustomerBooking[]> => {
      const { data, error } = await supabase
        .from("bookings")
        .select("*")
        .eq("customer_id", customerId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      if (!data?.length) return [];

      const workerIds = [...new Set(data.map((b) => b.worker_id))];
      const bookingIds = data.map((b) => b.id);

      const { data: workers } = await supabase
        .from("worker_profiles")
        .select("id, user_id, profession, headline")
        .in("id", workerIds);

      const userIds = (workers ?? []).map((w) => w.user_id);
      const [profilesRes, paymentsRes, reviewsRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name, phone, avatar_url")
          .in("id", userIds.length ? userIds : ["00000000-0000-0000-0000-000000000000"]),
        supabase.from("payments").select("*").in("booking_id", bookingIds),
        supabase.from("reviews").select("booking_id").eq("customer_id", customerId!),
      ]);

      const profileByUser = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
      const workerById = new Map((workers ?? []).map((w) => [w.id, w]));
      // A booking can hold several payment rows; a paid one always wins.
      const paymentByBooking = new Map<string, NonNullable<typeof paymentsRes.data>[number]>();
      for (const p of paymentsRes.data ?? []) {
        const cur = paymentByBooking.get(p.booking_id);
        if (!cur || (cur.status !== "paid" && p.status === "paid"))
          paymentByBooking.set(p.booking_id, p);
      }
      const reviewed = new Set((reviewsRes.data ?? []).map((r) => r.booking_id));

      return data.map((b) => {
        const w = workerById.get(b.worker_id);
        const p = w ? profileByUser.get(w.user_id) : undefined;
        const pay = paymentByBooking.get(b.id);
        return {
          id: b.id,
          short_id: shortId(b.id),
          worker_id: b.worker_id,
          worker_user_id: w?.user_id ?? null,
          worker_name: p?.full_name?.trim() || "Professional",
          worker_phone: p?.phone ?? null,
          worker_avatar: p?.avatar_url ?? null,
          profession: w?.profession || w?.headline || "Service professional",
          service: b.service_title || w?.profession || "Service request",
          scheduled_at: b.scheduled_at,
          created_at: b.created_at,
          status: b.status as BookingStatus,
          payment_status: (pay?.status as string) ?? "pending",
          payment_method: pay?.method ?? null,
          payment_date: pay && pay.status === "paid" ? pay.created_at : null,
          price: Number(b.price ?? 0),
          address: b.address,
          notes: b.notes,
          reviewed: reviewed.has(b.id),
        };
      });
    },
  });
}

/** People the signed-in user is allowed to chat with — only booking counterparties. */
export function useChatPartners(userId?: string, role?: "customer" | "worker") {
  return useQuery({
    queryKey: ["chat-partners", userId, role],
    enabled: Boolean(userId && role),
    staleTime: 20_000,
    queryFn: async (): Promise<
      { userId: string; name: string; avatar: string | null; subtitle: string }[]
    > => {
      if (role === "worker") {
        const { data: wp } = await supabase
          .from("worker_profiles")
          .select("id")
          .eq("user_id", userId!)
          .maybeSingle();
        if (!wp) return [];
        const { data: bookings } = await supabase
          .from("bookings")
          .select("customer_id")
          .eq("worker_id", wp.id)
          .in("status", CHAT_STATUSES);
        const ids = [...new Set((bookings ?? []).map((b) => b.customer_id))];
        if (!ids.length) return [];
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, full_name, avatar_url")
          .in("id", ids);
        return (profiles ?? []).map((p) => ({
          userId: p.id,
          name: p.full_name?.trim() || "Customer",
          avatar: p.avatar_url,
          subtitle: "Customer",
        }));
      }

      const { data: bookings } = await supabase
        .from("bookings")
        .select("worker_id")
        .eq("customer_id", userId!)
        .in("status", CHAT_STATUSES);
      const workerIds = [...new Set((bookings ?? []).map((b) => b.worker_id))];
      if (!workerIds.length) return [];
      const { data: workers } = await supabase
        .from("worker_profiles")
        .select("id, user_id, profession")
        .in("id", workerIds);
      const userIds = (workers ?? []).map((w) => w.user_id);
      if (!userIds.length) return [];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url")
        .in("id", userIds);
      const professionByUser = new Map((workers ?? []).map((w) => [w.user_id, w.profession]));
      return (profiles ?? []).map((p) => ({
        userId: p.id,
        name: p.full_name?.trim() || "Professional",
        avatar: p.avatar_url,
        subtitle: professionByUser.get(p.id) || "Professional",
      }));
    },
  });
}

export type NotificationRow = {
  id: string;
  title: string;
  body: string | null;
  type: string;
  is_read: boolean;
  created_at: string;
};

export function useNotifications(userId?: string) {
  return useQuery({
    queryKey: ["notifications", userId],
    enabled: Boolean(userId),
    staleTime: 10_000,
    queryFn: async (): Promise<NotificationRow[]> => {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return (data ?? []) as NotificationRow[];
    },
  });
}

export async function notify(input: {
  userId: string;
  title: string;
  body?: string;
  type?: string;
}) {
  await supabase.from("notifications").insert({
    user_id: input.userId,
    title: input.title,
    body: input.body ?? null,
    type: input.type ?? "info",
  });
}

export type NewBooking = {
  customerId: string;
  customerName: string;
  workerProfileId: string;
  workerUserId: string;
  service: string;
  date: string;
  time: string;
  address: string;
  notes: string;
  price: number;
  urgency: "normal" | "urgent" | "emergency";
};

/** Creates the booking, its pending payment record and the worker notification. */
export async function createBooking(input: NewBooking) {
  const scheduled = new Date(`${input.date}T${input.time || "09:00"}`);
  const { data, error } = await supabase
    .from("bookings")
    .insert({
      customer_id: input.customerId,
      worker_id: input.workerProfileId,
      service_title: input.service,
      scheduled_at: scheduled.toISOString(),
      address: input.address || null,
      notes: input.notes || null,
      price: input.price,
      urgency: input.urgency,
      status: "pending",
    })
    .select("id")
    .single();
  if (error) throw error;

  await notify({
    userId: input.workerUserId,
    title: `New booking received from ${input.customerName}`,
    body: `${input.service} · ${scheduled.toLocaleString()}`,
    type: "booking",
  });

  return data.id;
}

/** Customer settles a completed booking. Stores the payment + notifies the worker. */
export async function payBooking(input: {
  bookingId: string;
  customerId: string;
  customerName: string;
  workerUserId: string | null;
  amount: number;
  method: string;
}) {
  const { error } = await supabase.from("payments").insert({
    booking_id: input.bookingId,
    customer_id: input.customerId,
    amount: input.amount,
    method: input.method,
    status: "paid",
  });
  if (error) throw error;

  if (input.workerUserId) {
    await notify({
      userId: input.workerUserId,
      title: `Payment received from ${input.customerName}`,
      body: `₹${input.amount.toLocaleString()} for booking ${shortId(input.bookingId)}`,
      type: "payment",
    });
  }
  await notify({
    userId: input.customerId,
    title: "Payment successful",
    body: `₹${input.amount.toLocaleString()} paid for booking ${shortId(input.bookingId)}`,
    type: "payment",
  });
}

/** Customer review — only allowed after the booking is completed and paid. */
export async function submitReview(input: {
  bookingId: string;
  workerId: string;
  workerUserId: string | null;
  customerId: string;
  customerName: string;
  rating: number;
  comment: string;
}) {
  const { error } = await supabase.from("reviews").insert({
    booking_id: input.bookingId,
    worker_id: input.workerId,
    customer_id: input.customerId,
    rating: input.rating,
    comment: input.comment || null,
  });
  if (error) throw error;

  if (input.workerUserId) {
    await notify({
      userId: input.workerUserId,
      title: `New ${input.rating}★ review from ${input.customerName}`,
      body: input.comment || undefined,
      type: "review",
    });
  }
}
