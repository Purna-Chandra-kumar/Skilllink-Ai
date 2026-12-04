import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

export type BookingStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "in_progress"
  | "completed"
  | "cancelled";

export type WorkerBooking = {
  id: string;
  short_id: string;
  customer_id: string;
  customer_name: string;
  customer_phone: string | null;
  customer_avatar: string | null;
  service: string;
  scheduled_at: string | null;
  status: BookingStatus;
  payment_status: string;
  price: number;
  address: string | null;
  notes: string | null;
  created_at: string;
};

const shortId = (id: string) => `#${id.slice(0, 8).toUpperCase()}`;

/** Live bookings for one worker, joined with customer profile, service and payment. */
export function useWorkerBookings(workerProfileId?: string) {
  return useQuery({
    queryKey: ["worker-bookings", workerProfileId],
    enabled: Boolean(workerProfileId),
    staleTime: 20_000,
    queryFn: async (): Promise<WorkerBooking[]> => {
      const { data: bookings, error } = await supabase
        .from("bookings")
        .select("*")
        .eq("worker_id", workerProfileId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      if (!bookings?.length) return [];

      const customerIds = [...new Set(bookings.map((b) => b.customer_id))];
      const serviceIds = [
        ...new Set(bookings.map((b) => b.service_id).filter(Boolean)),
      ] as string[];
      const bookingIds = bookings.map((b) => b.id);

      const [profilesRes, servicesRes, paymentsRes] = await Promise.all([
        supabase.from("profiles").select("id, full_name, phone, avatar_url").in("id", customerIds),
        serviceIds.length
          ? supabase.from("services").select("id, title").in("id", serviceIds)
          : Promise.resolve({ data: [] as { id: string; title: string }[] }),
        supabase.from("payments").select("booking_id, status").in("booking_id", bookingIds),
      ]);

      const profileById = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
      const serviceById = new Map((servicesRes.data ?? []).map((s) => [s.id, s.title]));
      const paymentByBooking = new Map<string, string>();
      for (const p of paymentsRes.data ?? []) {
        const cur = paymentByBooking.get(p.booking_id);
        if (!cur || (cur !== "paid" && p.status === "paid"))
          paymentByBooking.set(p.booking_id, p.status);
      }

      return bookings.map((b) => {
        const p = profileById.get(b.customer_id);
        return {
          id: b.id,
          short_id: shortId(b.id),
          customer_id: b.customer_id,
          customer_name: p?.full_name?.trim() || "Customer",
          customer_phone: p?.phone ?? null,
          customer_avatar: p?.avatar_url ?? null,
          service:
            b.service_title || (b.service_id && serviceById.get(b.service_id)) || "Service request",
          scheduled_at: b.scheduled_at,
          status: b.status as BookingStatus,
          payment_status: paymentByBooking.get(b.id) ?? "pending",
          price: Number(b.price ?? 0),
          address: b.address,
          notes: b.notes,
          created_at: b.created_at,
        };
      });
    },
  });
}

export type WorkerPayment = {
  id: string;
  booking_id: string;
  short_booking_id: string;
  customer_name: string;
  amount: number;
  method: string;
  status: string;
  created_at: string;
};

export function useWorkerPayments(bookings: WorkerBooking[] | undefined, enabled: boolean) {
  const ids = (bookings ?? []).map((b) => b.id);
  return useQuery({
    queryKey: ["worker-payments", ids],
    enabled: enabled && ids.length > 0,
    staleTime: 20_000,
    queryFn: async (): Promise<WorkerPayment[]> => {
      const { data, error } = await supabase
        .from("payments")
        .select("*")
        .in("booking_id", ids)
        .order("created_at", { ascending: false });
      if (error) throw error;
      const byBooking = new Map((bookings ?? []).map((b) => [b.id, b]));
      return (data ?? []).map((p) => ({
        id: p.id,
        booking_id: p.booking_id,
        short_booking_id: shortId(p.booking_id),
        customer_name: byBooking.get(p.booking_id)?.customer_name ?? "Customer",
        amount: Number(p.amount ?? 0),
        method: p.method,
        status: p.status as string,
        created_at: p.created_at,
      }));
    },
  });
}

export type WorkerReview = {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  booking_id: string | null;
  short_booking_id: string | null;
  customer_name: string;
  customer_avatar: string | null;
  service: string;
};

export function useWorkerReviews(workerProfileId?: string) {
  return useQuery({
    queryKey: ["worker-reviews", workerProfileId],
    enabled: Boolean(workerProfileId),
    staleTime: 30_000,
    queryFn: async (): Promise<WorkerReview[]> => {
      const { data, error } = await supabase
        .from("reviews")
        .select("*")
        .eq("worker_id", workerProfileId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      if (!data?.length) return [];

      const customerIds = [...new Set(data.map((r) => r.customer_id))];
      const bookingIds = data.map((r) => r.booking_id).filter(Boolean) as string[];

      const [profilesRes, bookingsRes] = await Promise.all([
        supabase.from("profiles").select("id, full_name, avatar_url").in("id", customerIds),
        bookingIds.length
          ? supabase.from("bookings").select("id, service_id").in("id", bookingIds)
          : Promise.resolve({ data: [] as { id: string; service_id: string | null }[] }),
      ]);

      const serviceIds = [
        ...new Set((bookingsRes.data ?? []).map((b) => b.service_id).filter(Boolean)),
      ] as string[];
      const servicesRes = serviceIds.length
        ? await supabase.from("services").select("id, title").in("id", serviceIds)
        : { data: [] as { id: string; title: string }[] };

      const profileById = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
      const serviceByBooking = new Map(
        (bookingsRes.data ?? []).map((b) => [
          b.id,
          (servicesRes.data ?? []).find((s) => s.id === b.service_id)?.title ?? "Service",
        ]),
      );

      return data.map((r) => {
        const p = profileById.get(r.customer_id);
        return {
          id: r.id,
          rating: r.rating,
          comment: r.comment,
          created_at: r.created_at,
          booking_id: r.booking_id,
          short_booking_id: r.booking_id ? shortId(r.booking_id) : null,
          customer_name: p?.full_name?.trim() || "Customer",
          customer_avatar: p?.avatar_url ?? null,
          service: (r.booking_id && serviceByBooking.get(r.booking_id)) || "Service",
        };
      });
    },
  });
}

export type ChatMessageRow = {
  id: string;
  booking_id: string | null;
  sender_id: string;
  receiver_id: string;
  message: string;
  is_read: boolean;
  created_at: string;
};

/** Every message the signed-in user is part of. */
export function useMyMessages(userId?: string) {
  return useQuery({
    queryKey: ["my-messages", userId],
    enabled: Boolean(userId),
    staleTime: 5_000,
    queryFn: async (): Promise<ChatMessageRow[]> => {
      const { data, error } = await supabase
        .from("chat_messages")
        .select("*")
        .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as ChatMessageRow[];
    },
  });
}

export function useProfilesByIds(ids: string[]) {
  const unique = [...new Set(ids)].sort();
  return useQuery({
    queryKey: ["profiles-by-ids", unique],
    enabled: unique.length > 0,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url, phone")
        .in("id", unique);
      if (error) throw error;
      return data ?? [];
    },
  });
}

/** Worker moves a booking forward and the customer is notified straight away. */
export async function updateBookingStatus(input: {
  bookingId: string;
  customerId: string;
  workerName: string;
  service: string;
  next: BookingStatus;
}) {
  const { error } = await supabase
    .from("bookings")
    .update({ status: input.next })
    .eq("id", input.bookingId);
  if (error) throw error;

  const titles: Partial<Record<BookingStatus, string>> = {
    accepted: `${input.workerName} accepted your booking`,
    rejected: `${input.workerName} declined your booking`,
    in_progress: `${input.workerName} started your job`,
    completed: `${input.workerName} marked your job as completed`,
    cancelled: "Your booking was cancelled",
  };
  const title = titles[input.next];
  if (!title) return;

  await supabase.from("notifications").insert({
    user_id: input.customerId,
    title,
    body:
      input.next === "completed"
        ? `${input.service} — you can now proceed to payment.`
        : input.next === "accepted"
          ? `${input.service} — messaging is now enabled.`
          : input.service,
    type: "booking",
  });
}
