import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { EmptyState, SectionHeader } from "@/components/dashboard/stat-card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useChatPartners } from "@/lib/customer-data";
import { useSession } from "@/lib/session";
import { useMyMessages, useProfilesByIds, type ChatMessageRow } from "@/lib/worker-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/messages")({
  head: () => ({
    meta: [
      { title: "Messages — SkillLink AI" },
      {
        name: "description",
        content: "Real-time chat with your professionals, including photos and job updates.",
      },
      { property: "og:title", content: "Messages — SkillLink AI" },
      {
        property: "og:description",
        content: "Real-time chat with your professionals, including photos and job updates.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MessagesPage,
});

function MessagesPage() {
  const { data: session } = useSession();
  const userId = session?.userId;
  const queryClient = useQueryClient();
  const { data: messages, isLoading } = useMyMessages(userId);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const rows = useMemo(() => messages ?? [], [messages]);

  // Realtime: refresh the thread list whenever a new message touches this user.
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`chat-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_messages" }, () =>
        queryClient.invalidateQueries({ queryKey: ["my-messages", userId] }),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, queryClient]);

  // Chat is only allowed with people you share a confirmed booking with.
  const { data: partners = [] } = useChatPartners(
    userId,
    session?.role === "worker" ? "worker" : "customer",
  );
  const allowed = useMemo(() => new Set(partners.map((p) => p.userId)), [partners]);

  const threads = useMemo(() => {
    const map = new Map<
      string,
      { partnerId: string; last: ChatMessageRow | null; unread: number }
    >();
    for (const p of partners) map.set(p.userId, { partnerId: p.userId, last: null, unread: 0 });
    for (const m of rows) {
      const partnerId = m.sender_id === userId ? m.receiver_id : m.sender_id;
      if (!allowed.has(partnerId)) continue;
      const cur = map.get(partnerId);
      const unread = (cur?.unread ?? 0) + (m.receiver_id === userId && !m.is_read ? 1 : 0);
      map.set(partnerId, { partnerId, last: m, unread });
    }
    return [...map.values()].sort(
      (a, b) =>
        new Date(b.last?.created_at ?? 0).getTime() - new Date(a.last?.created_at ?? 0).getTime(),
    );
  }, [rows, userId, partners, allowed]);

  const partnerById = new Map(partners.map((p) => [p.userId, p]));
  const { data: profiles } = useProfilesByIds(threads.map((t) => t.partnerId));
  const profileById = new Map((profiles ?? []).map((p) => [p.id, p]));

  const active = activeId ?? threads[0]?.partnerId ?? null;
  const thread = rows.filter((m) => m.sender_id === active || m.receiver_id === active);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [thread.length]);

  // Mark the open conversation as read.
  useEffect(() => {
    if (!active || !userId) return;
    const unread = thread.filter((m) => m.receiver_id === userId && !m.is_read).map((m) => m.id);
    if (!unread.length) return;
    void supabase
      .from("chat_messages")
      .update({ is_read: true })
      .in("id", unread)
      .then(() => queryClient.invalidateQueries({ queryKey: ["my-messages", userId] }));
  }, [active, userId, thread, queryClient]);

  async function send() {
    const text = draft.trim();
    if (!text || !active || !userId) return;
    setDraft("");
    await supabase
      .from("chat_messages")
      .insert({ sender_id: userId, receiver_id: active, message: text });
    await queryClient.invalidateQueries({ queryKey: ["my-messages", userId] });
  }

  return (
    <div className="mx-auto max-w-6xl">
      <SectionHeader
        title="Messages"
        description="Chat with customers and professionals in real time."
      />

      {isLoading ? (
        <div className="bg-muted h-[520px] animate-pulse rounded-3xl" />
      ) : threads.length === 0 ? (
        <EmptyState
          title="No conversations yet"
          description="Messages started from a booking or a worker profile will appear here."
        />
      ) : (
        <div className="bg-card grid h-[560px] overflow-hidden rounded-3xl border md:grid-cols-[280px_1fr]">
          <div className="overflow-y-auto border-b md:border-r md:border-b-0">
            {threads.map((t) => {
              const p = profileById.get(t.partnerId);
              const name = p?.full_name?.trim() || partnerById.get(t.partnerId)?.name || "User";
              return (
                <button
                  key={t.partnerId}
                  onClick={() => setActiveId(t.partnerId)}
                  className={cn(
                    "flex w-full items-center gap-3 border-b p-4 text-left transition",
                    active === t.partnerId ? "bg-primary-soft/60" : "hover:bg-muted",
                  )}
                >
                  <Avatar className="size-10">
                    <AvatarImage src={p?.avatar_url ?? undefined} alt="" />
                    <AvatarFallback className="bg-primary-soft text-primary text-xs font-semibold">
                      {name.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{name}</p>
                    <p className="text-muted-foreground truncate text-xs">
                      {t.last?.message ?? partnerById.get(t.partnerId)?.subtitle ?? "Say hello"}
                    </p>
                  </div>
                  {t.unread > 0 && (
                    <span className="bg-primary text-primary-foreground flex size-5 items-center justify-center rounded-full text-[10px] font-bold">
                      {t.unread}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex min-h-0 flex-col">
            <div className="flex-1 space-y-2 overflow-y-auto p-5">
              {thread.map((m) => {
                const mine = m.sender_id === userId;
                return (
                  <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                    <div
                      className={cn(
                        "max-w-[75%] rounded-2xl px-4 py-2.5 text-sm",
                        mine
                          ? "bg-primary text-primary-foreground rounded-br-md"
                          : "bg-muted rounded-bl-md",
                      )}
                    >
                      {m.message}
                      <span
                        className={cn(
                          "mt-1 block text-[10px]",
                          mine ? "text-primary-foreground/70" : "text-muted-foreground",
                        )}
                      >
                        {new Date(m.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </div>
                );
              })}
              {typing && <p className="text-muted-foreground text-xs italic">You are typing…</p>}
              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
              className="flex items-center gap-2 border-t p-4"
            >
              <Input
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  setTyping(e.target.value.length > 0);
                }}
                onBlur={() => setTyping(false)}
                placeholder="Type a message…"
                className="rounded-full"
              />
              <Button type="submit" size="icon" className="rounded-full" aria-label="Send">
                <Send className="size-4" />
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
