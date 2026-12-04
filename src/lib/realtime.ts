import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { supabase } from "@/integrations/supabase/client";

const TABLE_KEYS: Record<string, string[]> = {
  bookings: ["worker-bookings", "customer-bookings", "chat-partners", "worker-payments"],
  payments: ["worker-payments", "customer-bookings"],
  reviews: ["worker-reviews", "customer-bookings", "workers"],
  notifications: ["notifications"],
  chat_messages: ["my-messages"],
};

/**
 * One shared realtime channel for the signed-in user. Any write on the tables
 * both dashboards depend on refreshes the relevant caches — no manual reload.
 */
export function useRealtimeSync(userId?: string) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId) return;
    const channel = supabase.channel(`sync-${userId}`);

    for (const table of Object.keys(TABLE_KEYS)) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, () => {
        for (const key of TABLE_KEYS[table]) {
          void queryClient.invalidateQueries({ queryKey: [key] });
        }
      });
    }

    channel.subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, queryClient]);
}
